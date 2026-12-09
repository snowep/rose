import { DivisionCard } from "@/components/features/divisions/DivisionCard";
import { PageContainer } from "@/components/organisms/PageContainer/PageContainer";
import { divisionRepository } from "@/domains/divisions/repository";
import { DIVISIONS } from "@/domains/divisions/types";
import { Box, Typography } from "@mui/material";

export const dynamic = "force-dynamic";

export default async function DivisionsPage() {
  const divisions = await divisionRepository.getDivisions();

  return (
    <PageContainer>
      <Box>
        <Typography variant="h3" component="h1" sx={{ fontWeight: 600 }} gutterBottom>
          Divisions
        </Typography>
        <Typography variant="body1" color="text.secondary">
          6 divisions, 45 specialists, 6 Division Heads
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 3,
        }}
      >
        {divisions.map((division) => {
          const meta = DIVISIONS[division.id];
          return (
            <DivisionCard
              key={division.id}
              division={{
                id: division.id,
                name: division.name,
                headId: division.headId,
                capacity: division.capacity,
                activeTaskCount: division.activeTaskCount,
                color: division.color,
              }}
              meta={{
                id: meta.id,
                name: meta.name,
                color: meta.color,
                icon: meta.icon,
                description: meta.description,
              }}
            />
          );
        })}
      </Box>
    </PageContainer>
  );
}
