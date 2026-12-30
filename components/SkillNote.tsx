import { say, type Lang, type Skill } from '@/lib/content';

/** Bir satıra ideal sığan harf sayısı ve en çok satır. */
const LINE = 28;
const LINES = 3;

/** Adları bölmeden, sırayı bozmadan en çok üç satıra dağıtır; satırlar olabildiğince eşit uzunluktadır. */
function rows(items: string[]): string[][] {
  const wide = (a: string[]) => a.join(', ').length + 1;
  const split = (list: string[], n: number): string[][] => {
    if (n === 1 || list.length === 1) return [list];
    let best: string[][] = [list];
    const cost = (r: string[][]) => r.reduce((sum, a) => sum + wide(a) ** 4, 0);
    for (let i = 1; i < list.length; i++) {
      const r = [list.slice(0, i), ...split(list.slice(i), n - 1)];
      if (cost(r) < cost(best)) best = r;
    }
    return best;
  };
  return split(items, Math.min(LINES, Math.ceil(wide(items) / LINE)));
}

/** Bir gezegenin yanındaki yetenek alanı ve teknolojileri. */
export default function SkillNote({ skill, lang }: { skill: Skill; lang: Lang }) {
  const lines = rows(skill.items);
  return (
    <div className="skill">
      <h2>{say(skill.field, lang)}</h2>
      <p>
        {lines.map((line, i) => (
          <span key={line[0]}>{line.join(', ') + (i < lines.length - 1 ? ', ' : '')}</span>
        ))}
      </p>
    </div>
  );
}
