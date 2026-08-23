import { PublishCommand, type SNSClient } from '@aws-sdk/client-sns';
import { formatTime } from '../../src/core/time';
import type { SeatAlert } from './diff';

export interface Notifier {
  name: string;
  /** Rejects if the message was not accepted. */
  send(alert: SeatAlert): Promise<void>;
}

export function alertHeadline({ watch, open }: SeatAlert): string {
  return `${watch.course} ${watch.section}: ${open} ${open === 1 ? 'seat' : 'seats'} opened!`;
}

export function alertDetails({ courseTitle, section }: SeatAlert): string {
  const times = section.meetings.map(
    (m) => `${m.days.join('')} ${formatTime(m.start)} to ${formatTime(m.end)}, ${m.building} ${m.room}`,
  );
  return [courseTitle, ...times, `${section.enrolled} of ${section.capacity} enrolled`].join('\n');
}

const REGISTER_URL = 'https://www.beartracks.ualberta.ca';
const U_OF_A_GREEN = 0x007c41;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function discordNotifier(webhookUrl: string): Notifier {
  const post = (alert: SeatAlert) =>
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        username: 'bearseat',
        // Course text comes from the snapshot, so don't let it ping anyone.
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: alertHeadline(alert),
            description: alertDetails(alert),
            url: REGISTER_URL,
            color: U_OF_A_GREEN,
          },
        ],
      }),
    });

  return {
    name: 'Discord',
    async send(alert) {
      let response = await post(alert);
      if (response.status === 429) {
        const seconds = Number(response.headers.get('retry-after')) || 1;
        await sleep(Math.min(seconds, 5) * 1000);
        response = await post(alert);
      }
      if (!response.ok) throw new Error(`Discord replied ${response.status}`);
    },
  };
}

export function snsNotifier(client: SNSClient, topicArn: string): Notifier {
  return {
    name: 'SNS',
    async send(alert) {
      await client.send(
        new PublishCommand({
          TopicArn: topicArn,
          // SNS only accepts printable ASCII subjects under 100 characters.
          Subject: alertHeadline(alert).replace(/[^\x20-\x7e]/g, '?').slice(0, 99),
          Message: `${alertHeadline(alert)}\n${alertDetails(alert)}\n\nRegister: ${REGISTER_URL}`,
        }),
      );
    },
  };
}
