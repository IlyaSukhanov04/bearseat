# The same stack as aws/template.yaml, for people who use Terraform.
# Run `npm run lambda:build` first: this zips aws/dist.

terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

provider "aws" {
  region = var.region
}

variable "region" {
  type        = string
  default     = "ca-west-1"
  description = "AWS region. The default is Calgary, the closest one to campus."
}

variable "snapshot_url" {
  type        = string
  description = "Where to download the section snapshot (see docs/snapshot-format.md)."

  validation {
    condition     = startswith(var.snapshot_url, "https://")
    error_message = "snapshot_url must be an https:// URL."
  }
}

variable "discord_webhook_url" {
  type        = string
  default     = ""
  sensitive   = true
  description = "Discord webhook for alerts. Leave empty to only use email."
}

variable "alert_email" {
  type        = string
  default     = ""
  description = "Email address for SNS alerts. Leave empty to only use Discord."
}

locals {
  name      = "bearseat"
  use_email = var.alert_email != ""
}

resource "aws_dynamodb_table" "watches" {
  name         = "${local.name}-watches"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "term"
  range_key    = "seat"

  attribute {
    name = "term"
    type = "S"
  }

  attribute {
    name = "seat"
    type = "S"
  }
}

resource "aws_sns_topic" "alerts" {
  count = local.use_email ? 1 : 0
  name  = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  count     = local.use_email ? 1 : 0
  topic_arn = aws_sns_topic.alerts[0].arn
  protocol  = "email"
  endpoint  = var.alert_email
}

data "archive_file" "watcher" {
  type        = "zip"
  source_file = "${path.module}/../aws/dist/handler.js"
  output_path = "${path.module}/.terraform/watcher.zip"
}

data "aws_iam_policy_document" "assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "watcher" {
  statement {
    actions   = ["dynamodb:Scan", "dynamodb:UpdateItem"]
    resources = [aws_dynamodb_table.watches.arn]
  }

  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.watcher.arn}:*"]
  }

  dynamic "statement" {
    for_each = aws_sns_topic.alerts
    content {
      actions   = ["sns:Publish"]
      resources = [statement.value.arn]
    }
  }
}

resource "aws_iam_role" "watcher" {
  name               = "${local.name}-watcher"
  assume_role_policy = data.aws_iam_policy_document.assume_role.json
}

resource "aws_iam_role_policy" "watcher" {
  role   = aws_iam_role.watcher.id
  policy = data.aws_iam_policy_document.watcher.json
}

resource "aws_cloudwatch_log_group" "watcher" {
  name              = "/aws/lambda/${local.name}-watcher"
  retention_in_days = 14
}

resource "aws_lambda_function" "watcher" {
  function_name    = "${local.name}-watcher"
  description      = "Alerts when a watched section has a free seat"
  role             = aws_iam_role.watcher.arn
  filename         = data.archive_file.watcher.output_path
  source_code_hash = data.archive_file.watcher.output_base64sha256
  handler          = "handler.handler"
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  memory_size      = 256
  timeout          = 60

  environment {
    variables = {
      TABLE_NAME          = aws_dynamodb_table.watches.name
      SNAPSHOT_URL        = var.snapshot_url
      DISCORD_WEBHOOK_URL = var.discord_webhook_url
      SNS_TOPIC_ARN       = local.use_email ? aws_sns_topic.alerts[0].arn : ""
    }
  }

  lifecycle {
    precondition {
      condition     = local.use_email || var.discord_webhook_url != ""
      error_message = "Set discord_webhook_url, alert_email, or both."
    }
  }

  depends_on = [aws_cloudwatch_log_group.watcher]
}

# The next check is 5 minutes away, so there's no point retrying a failed one.
resource "aws_lambda_function_event_invoke_config" "watcher" {
  function_name          = aws_lambda_function.watcher.function_name
  maximum_retry_attempts = 0
}

resource "aws_cloudwatch_event_rule" "every_five_minutes" {
  name                = "${local.name}-every-5-minutes"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "watcher" {
  rule = aws_cloudwatch_event_rule.every_five_minutes.name
  arn  = aws_lambda_function.watcher.arn
}

resource "aws_lambda_permission" "events" {
  statement_id  = "AllowEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.watcher.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.every_five_minutes.arn
}

output "table_name" {
  description = "Pass this to npm run watch:import."
  value       = aws_dynamodb_table.watches.name
}

output "function_name" {
  value = aws_lambda_function.watcher.function_name
}
