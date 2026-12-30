import { Fragment } from 'react';
import type { Skill } from '@/lib/content';

/** Bir gezegenin yanındaki yetenek alanı ve teknolojileri. */
export default function SkillNote({ skill }: { skill: Skill }) {
  return (
    <div className="skill">
      <h2>{skill.field}</h2>
      <p>
        {skill.items.map((name, i) => (
          <Fragment key={name}>
            <span>{name + (i < skill.items.length - 1 ? ',' : '')}</span>{' '}
          </Fragment>
        ))}
      </p>
    </div>
  );
}
