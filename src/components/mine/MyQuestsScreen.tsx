"use client";

import type { ReactNode } from "react";
import { CandyButton, CandyLink } from "@/components/candy/CandyButton";
import { QuestCard } from "@/components/discover/QuestCard";
import { QuestCardSkeletons } from "@/components/discover/QuestCardSkeleton";
import type { QuestListItem } from "@/lib/api/types";
import { useMe } from "@/lib/queries/me";

const NOTICE =
  "mb-4.5 rounded-candy-card border-3 border-white bg-card px-5 py-7 text-center shadow-candy-empty";
const SECTION_TITLE = "mt-5 mb-2.5 text-candy-h2 font-extrabold";

/** My quests: what you've built and what you've joined, as in mineView(). */
export function MyQuestsScreen() {
  const me = useMe();

  if (me.isPending) {
    return (
      <section>
        <h2 className={SECTION_TITLE}>Created by you</h2>
        <QuestCardSkeletons count={2} />
      </section>
    );
  }

  if (me.isError) {
    return (
      <div role="alert" className={`${NOTICE} mt-5`}>
        <div aria-hidden="true" className="text-candy-empty">
          😵
        </div>
        <h2 className="text-candy-h2 font-extrabold">Couldn’t load your quests</h2>
        <p className="mt-1.5 mb-4 font-semibold text-muted">Check your connection and try again.</p>
        <CandyButton onClick={() => me.refetch()} disabled={me.isFetching}>
          {me.isFetching ? "Retrying…" : "Retry"}
        </CandyButton>
      </div>
    );
  }

  return (
    <>
      <Section title="Created by you" quests={me.data.createdQuests}>
        <Empty icon="✏️" title="No quests built yet" href="/create" action="Create a quest">
          String stops from the quest map into your own route.
        </Empty>
      </Section>
      <Section title="Joined" quests={me.data.joinedQuests}>
        <Empty icon="🎒" title="Nothing joined yet" href="/discover" action="Browse quests">
          Browse Discover and join one that fits your weekend.
        </Empty>
      </Section>
    </>
  );
}

function Section({
  title,
  quests,
  children,
}: {
  title: string;
  quests: QuestListItem[];
  /** The empty state. */
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className={SECTION_TITLE}>{title}</h2>
      {quests.length > 0
        ? quests.map((quest) => <QuestCard key={quest.id} quest={quest} showProgress />)
        : children}
    </section>
  );
}

function Empty({
  icon,
  title,
  href,
  action,
  children,
}: {
  icon: string;
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <div className={NOTICE}>
      <div aria-hidden="true" className="text-candy-empty">
        {icon}
      </div>
      <h3 className="text-candy-h2 font-extrabold">{title}</h3>
      <p className="mt-1.5 mb-4 font-semibold text-muted">{children}</p>
      <CandyLink href={href}>{action}</CandyLink>
    </div>
  );
}
