import { href } from '../router';

export function Placeholder(props: { title: string; detail: string }) {
  return (
    <section>
      <h1>{props.title}</h1>
      <p class="lead">{props.detail}</p>
      <p class="notice">Sezione in costruzione: arriverà in una delle prossime fasi.</p>
      <p>
        <a class="btn" href={href('home')}>
          Torna alla Home
        </a>
      </p>
    </section>
  );
}
