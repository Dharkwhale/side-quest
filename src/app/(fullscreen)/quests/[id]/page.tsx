import { Suspense } from "react";

// params is runtime data under Cache Components: resolve it inside Suspense
// so the rest of the page stays in the static shell.
export default function QuestPage({ params }: PageProps<"/quests/[id]">) {
  return (
    <Suspense fallback={<h1>Quest</h1>}>
      {params.then(({ id }) => (
        <h1>Quest {id}</h1>
      ))}
    </Suspense>
  );
}
