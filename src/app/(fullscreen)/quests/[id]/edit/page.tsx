export default async function EditQuestPage({
  params,
}: PageProps<"/quests/[id]/edit">) {
  const { id } = await params;
  return <h1>Edit quest {id}</h1>;
}
