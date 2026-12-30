import type { FocusEventHandler } from 'react';
import type { Project } from '@/lib/content';

/** Tuvaldeki bir proje: adı, ne olduğu ve teknolojileri. Adresi olanın adı bağlantıdır. */
export default function ProjectNote({ project, ink, onFocus }: { project: Project; ink?: string; onFocus?: FocusEventHandler<HTMLAnchorElement> }) {
  // dış bağlantı işareti son sözcüğe asılır: satır nasıl kırılırsa kırılsın yanında durur, yer kaplamaz
  const cut = project.name.lastIndexOf(' ') + 1;
  const [rest, last] = [project.name.slice(0, cut), project.name.slice(cut)];
  return (
    <div className="project" style={{ color: ink }}>
      <h2>
        {project.href ? (
          <a href={project.href} target="_blank" rel="noopener noreferrer" draggable={false} onFocus={onFocus}>
            {rest}
            <span className="last">
              {last}
              <svg viewBox="0 0 12 12" aria-hidden>
                <path d="M4.6 2.2H1.4v8.4h8.4V7.4M7 1.4h3.6V5M10.4 1.6 5.4 6.6" />
              </svg>
            </span>
            <span className="sr-only"> (yeni sekmede açılır)</span>
          </a>
        ) : (
          project.name
        )}
      </h2>
      <p>{project.about}</p>
      <p className="tech">{project.tech.join(', ')}</p>
    </div>
  );
}
