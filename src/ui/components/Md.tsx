import { useMemo } from 'preact/hooks';
import { mdInline, mdToHtml } from '../markdown';

export function Md(props: { src: string; inline?: boolean; class?: string }) {
  const html = useMemo(
    () => (props.inline ? mdInline(props.src) : mdToHtml(props.src)),
    [props.src, props.inline],
  );
  return props.inline ? (
    <span class={props.class} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <div class={`md ${props.class ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
