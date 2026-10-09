import { Suspense } from "react";

export default function EditQuestPage({
  params,
}: PageProps<"/quests/[id]/edit">) {
  return (
    <Suspense fallback={<h1>Edit quest</h1>}>
      {params.then(({ id }) => (
        <h1>Edit quest {id}</h1>
      ))}
    </Suspense>
  );
}
