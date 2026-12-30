import type { Project } from '@/lib/content';

/** Tuvaldeki bir proje: adı, ne olduğu ve teknolojileri. */
export default function ProjectNote({ project, ink }: { project: Project; ink?: string }) {
  return (
    <div className="project" style={{ color: ink }}>
      <h2>{project.name}</h2>
      <p>{project.about}</p>
      <p className="tech">{project.tech.join(', ')}</p>
    </div>
  );
}
