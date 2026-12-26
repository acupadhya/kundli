// Puts each plan inside the shortest-lasting plan whose dates hold all of its own, as [{ plan, inside: [...] }].
// Plans with the very same dates stay side by side, and so do ones that only overlap.
// A combined consultation has several periods in parts: what falls in a gap between them is not inside it.
export function nest(plans) {
  const parts = (p) => (p.parts?.length ? p.parts : [p]);
  const holds = (a, b) => parts(b).every((x) => parts(a).some((y) => y.start <= x.start && x.end <= y.end));
  const lasts = (p) => parts(p).reduce((sum, { start, end }) => sum + Date.parse(end) - Date.parse(start), 0);
  const begins = (p) => Math.min(...parts(p).map(({ start }) => Date.parse(start)));
  const nodes = [...plans].sort((a, b) => begins(a) - begins(b) || lasts(b) - lasts(a)).map((plan) => ({ plan, inside: [] }));
  return nodes.filter((node) => {
    const around = nodes.filter(({ plan }) => holds(plan, node.plan) && !holds(node.plan, plan)).sort((a, b) => lasts(a.plan) - lasts(b.plan))[0];
    around?.inside.push(node);
    return !around;
  });
}
