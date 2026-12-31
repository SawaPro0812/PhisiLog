export const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

/** 20kg のバーに、片側へ付けるプレート(重い順)。ぴったり作れなければ null */
export function platesPerSide(total: number): number[] | null {
  let rest = (total - BAR_KG) / 2;
  if (rest < 0) return null;
  const out: number[] = [];
  for (const p of PLATES)
    while (rest >= p - 1e-9) {
      out.push(p);
      rest -= p;
    }
  return rest < 1e-9 ? out : null;
}
