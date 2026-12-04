import { DivisionOffice } from "@/components/organisms/DivisionOffice";
import { divisionRepository } from "@/domains/divisions/repository";
import { isValidDivisionId } from "@/domains/divisions/types";
import { notFound } from "next/navigation";

interface DivisionPageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";

export default async function DivisionPage({ params }: DivisionPageProps) {
  const { id } = await params;

  if (!isValidDivisionId(id)) {
    notFound();
  }

  const division = await divisionRepository.getDivisionById(id);

  if (!division) {
    notFound();
  }

  const roster = await divisionRepository.getRoster(id);

  if (!roster) {
    notFound();
  }

  return <DivisionOffice division={division} head={roster.head} specialists={roster.specialists} />;
}
