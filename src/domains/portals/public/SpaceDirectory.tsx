import { helpPath } from './client';
import { ArrowRight, BookOpen, LifeBuoy } from 'lucide-react';

type Space = { slug: string; name: string; articleCount?: number; description?:string; requestTypeCount?:number };
type Article = { space: string; spaceName: string; slug: string; title: string };

export default function SpaceDirectory({
  kind,
  spaces,
  empty,
  articles,
  more,
}: {
  kind: 'docs' | 'support';
  spaces: Space[];
  empty: string;
  articles?: Article[];
  more?: React.ReactNode;
}) {
  const prefix = kind === 'docs' ? helpPath('/docs/') : helpPath('/support/');
  const Icon = kind === 'docs' ? BookOpen : LifeBuoy;
  return (
    <section className="help-directory">
      <span className="community-portal-preview__eyebrow">{kind === 'docs' ? 'Documentation' : 'Support'}</span>
      <h1>{kind === 'docs' ? 'Browse documentation' : 'Your support desks'}</h1>
      {articles && articles.length > 0 && (
        <ul className="article-list">
          {articles.map((article) => (
            <li key={article.space + article.slug}>
              <a href={helpPath('/docs/') + article.space + '/articles/' + article.slug}>
                <span>
                  <strong>{article.title}</strong>
                  <span>{article.spaceName}</span>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {more}
      {!spaces.length ? <p className="community-portal-preview__empty">{empty}</p> : (
        <ul className="help-spaces">
          {spaces.map((space) => (
            <li key={space.slug}>
              <a href={prefix + space.slug}>
                <span>
                  <Icon size={18} aria-hidden="true" />
                  <strong>{space.name}</strong>
                  {space.description&&<small className="space-description">{space.description}</small>}
                  {kind==='support'&&<span>{space.requestTypeCount===1?'1 request type':(space.requestTypeCount??0)+' request types'}</span>}
                  {kind === 'docs' && <span>{space.articleCount ? space.articleCount === 1 ? '1 article' : space.articleCount + ' articles' : 'No published articles yet'}</span>}
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
