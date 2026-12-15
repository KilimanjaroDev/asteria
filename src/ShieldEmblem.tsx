/** A heraldic shield with a sign, a filled silhouette. The shield takes `--path-color`. */
export function ShieldEmblem({ sign }: { sign: string }) {
  return (
    <svg className="path-emblem" viewBox="0 0 40 46" aria-hidden="true" focusable="false">
      <path className="path-emblem__shield" d="M2 3h36v20c0 11-8 18-18 21C10 41 2 34 2 23Z" />
      <path className="path-emblem__sign" d={sign} />
    </svg>
  )
}
