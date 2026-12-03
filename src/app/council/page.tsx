import { CouncilChamber } from "@/components/organisms/CouncilChamber";
import { councilService } from "@/domains/council/service";

export const dynamic = "force-dynamic";

export default async function CouncilPage() {
  const members = await councilService.getAllMembers();
  const activeSession = await councilService.getActiveSession();

  return (
    <CouncilChamber
      members={members}
      activeSession={
        activeSession
          ? {
              id: activeSession.id,
              agenda: activeSession.agenda.map((item) => ({
                id: item.id,
                title: item.title,
                status: item.status,
              })),
            }
          : null
      }
    />
  );
}
