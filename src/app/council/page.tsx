import { CouncilChamber } from "@/components/organisms/CouncilChamber";
import { councilService } from "@/domains/council/service";

export const dynamic = "force-dynamic";

export default async function CouncilPage() {
  const members = await councilService.getAllMembers();

  return <CouncilChamber members={members} />;
}
