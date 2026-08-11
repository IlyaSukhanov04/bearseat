# Snapshot format

bearseat reads sections from a JSON snapshot. The app imports one from a file, and the AWS seat
watcher polls one from a URL. **Export snapshot** in the app writes the current catalogue in this
format, which is the easiest way to get a working example.

```json
{
  "term": {
    "name": "Fall 2026",
    "start": "2026-09-01",
    "end": "2026-12-08",
    "noClasses": ["2026-10-12"]
  },
  "courses": [
    {
      "code": "CMPUT 302",
      "title": "Introduction to Human Computer Interaction",
      "units": 3,
      "sections": [
        {
          "id": "LEC A1",
          "meetings": [
            { "days": "TR", "start": "11:00", "end": "12:20", "building": "CSC", "room": "B-10" }
          ],
          "capacity": 60,
          "enrolled": 59
        },
        {
          "id": "LAB D01",
          "meetings": [
            { "days": "M", "start": "14:00", "end": "16:50", "building": "CSC", "room": "2-29" }
          ],
          "capacity": 20,
          "enrolled": 12,
          "linkedTo": ["LEC A1"]
        }
      ]
    }
  ]
}
```

- `id` starts with `LEC`, `LAB` or `SEM`. You get one section of each kind a course has.
- `days` uses `M T W R F`, where `R` is Thursday. Times are 24-hour Edmonton time.
- `meetings` can be empty for online sections with no set time.
- `linkedTo` is optional. Use it when a lab has to be taken with certain lectures.
- `building` can be any code. Walking times only exist for the buildings on the campus map; the
  aliases `HC` (Humanities) and `ICE` (Donadeo) are understood.
