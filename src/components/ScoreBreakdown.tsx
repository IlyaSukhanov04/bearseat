import { RULE_LABELS, type Schedule } from '../solver/score';

export function ScoreBreakdown({ schedule, winter }: { schedule: Schedule; winter: boolean }) {
  return (
    <section className="panel" aria-labelledby="score-heading">
      <h2 id="score-heading">Why it scored {schedule.score}</h2>
      <p className="muted small">
        {schedule.walkMinutes} min of back-to-back walking a week, {schedule.outdoorMinutes} of it outside
        {winter ? ' by pedway routes' : ' by the shortest routes'}.
      </p>
      {schedule.penalties.length > 0 ? (
        <table>
          <tbody>
            {schedule.penalties.map(({ rule, points }) => (
              <tr key={rule}>
                <th scope="row">{RULE_LABELS[rule]}</th>
                <td className="num">−{points.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>It breaks none of your rules.</p>
      )}
    </section>
  );
}
