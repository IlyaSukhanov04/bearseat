import { useState } from 'react';
import type { Course } from '../core/types';
import { courseColor } from './courseColor';

interface Props {
  courses: Course[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function CoursePicker({ courses, selected, onChange }: Props) {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = courses.filter((course) => {
    const haystack = `${course.code} ${course.title}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
  const toggle = (code: string) =>
    onChange(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code]);

  return (
    <section className="panel" aria-labelledby="courses-heading">
      <h2 id="courses-heading">Courses</h2>
      {selected.length > 0 && (
        <div className="chips">
          {selected.map((code) => (
            <button
              key={code}
              className="chip course-tint"
              style={courseColor(selected, code)}
              onClick={() => toggle(code)}
              aria-label={`Remove ${code}`}
            >
              {code} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <input
        className="search"
        type="search"
        placeholder="Search, e.g. CMPUT 302 or algebra"
        aria-label="Search courses"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="courses">
        {matches.map((course) => (
          <li key={course.code}>
            <button
              aria-pressed={selected.includes(course.code)}
              onClick={() => toggle(course.code)}
              title={course.title}
            >
              <strong>{course.code}</strong>
              <span className="title">{course.title}</span>
            </button>
          </li>
        ))}
        {matches.length === 0 && <li className="muted small">No course matches "{query}".</li>}
      </ul>
    </section>
  );
}
