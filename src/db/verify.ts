import { db } from "./index";
import { councilMembers, councilSeats } from "./schema";

async function main() {
  const seats = await db.select().from(councilSeats);
  const members = await db.select().from(councilMembers);

  console.log("Seats:", JSON.stringify(seats, null, 2));
  console.log("Members:", JSON.stringify(members, null, 2));
}

main().catch(console.error);
