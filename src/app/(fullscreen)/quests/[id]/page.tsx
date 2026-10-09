export default async function QuestPage({
  params,
}: PageProps<"/quests/[id]">) {
  const { id } = await params;
  return <h1>Quest {id}</h1>;
}
