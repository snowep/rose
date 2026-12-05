"use client";

import { COUNCIL_IDENTITIES } from "@/domains/council/identities";
import type { CouncilMember } from "@/domains/council/types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import { Close as CloseIcon, ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { Avatar, Box, Chip, IconButton, Paper, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, useState } from "react";

const CHAMBER_WIDTH = 1000;
const CHAMBER_HEIGHT = 700;
const ELLIPSE_RX = 380;
const ELLIPSE_RY = 220;
const STATION_SIZE = 80;
const STATION_SIZE_EXPANDED = 240;

const ChamberWrapper = styled(Box)(() => ({
  display: "flex",
  flexDirection: "column",
  // Shell provides the scrollable main region; fill it without forcing 100vh overflow
  height: "calc(100vh - 64px - 48px)",
  minHeight: 560,
  backgroundColor: "#0a0a0f",
  overflow: "hidden",
  position: "relative",
  "&::before": {
    content: '""',
    position: "absolute",
    inset: 0,
    background: `
      radial-gradient(ellipse 80% 60% at 50% 40%, rgba(26, 26, 46, 0.8) 0%, transparent 70%),
      radial-gradient(circle at 20% 20%, rgba(88, 28, 135, 0.15) 0%, transparent 50%),
      radial-gradient(circle at 80% 80%, rgba(0, 188, 212, 0.1) 0%, transparent 50%),
      radial-gradient(circle at 40% 70%, rgba(233, 30, 99, 0.08) 0%, transparent 40%),
      radial-gradient(circle at 60% 30%, rgba(255, 152, 0, 0.08) 0%, transparent 40%),
    `,
    pointerEvents: "none",
    zIndex: 0,
  },
  "&::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E")`,
    pointerEvents: "none",
    zIndex: 1,
  },
}));

const ChamberHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: theme.spacing(2, 4),
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  position: "relative",
  zIndex: 10,
  background: "linear-gradient(180deg, rgba(10,10,15,0.95) 0%, transparent 100%)",
}));

const ChamberTitle = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(0.5),
}));

const StatusBadge = styled(Chip, {
  shouldForwardProp: (propName) => propName !== "$active",
})<{ $active: boolean }>(({ $active }) => ({
  fontSize: "0.7rem",
  fontWeight: 600,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  height: 24,
  backgroundColor: $active ? "rgba(76, 175, 80, 0.2)" : "rgba(255,255,255,0.08)",
  color: $active ? "#4caf50" : "rgba(255,255,255,0.6)",
  borderColor: $active ? "#4caf50" : "rgba(255,255,255,0.15)",
  "& .MuiChip-label": { padding: "0 8px" },
}));

const EllipseContainer = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  maxWidth: CHAMBER_WIDTH,
  aspectRatio: `${CHAMBER_WIDTH} / ${CHAMBER_HEIGHT}`,
  margin: "0 auto",
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  "&::before": {
    content: '""',
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    width: `${(ELLIPSE_RX * 2 * 100) / CHAMBER_WIDTH}%`,
    height: `${(ELLIPSE_RY * 2 * 100) / CHAMBER_HEIGHT}%`,
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "50%",
    boxShadow: `
      0 0 60px rgba(0, 188, 212, 0.08) inset,
      0 0 40px rgba(88, 28, 135, 0.06) inset,
      0 0 2px 2px rgba(255,255,255,0.03)
    `,
    pointerEvents: "none",
  },
  "&::after": {
    content: '""',
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    width: `${((ELLIPSE_RX * 2 - 20) * 100) / CHAMBER_WIDTH}%`,
    height: `${((ELLIPSE_RY * 2 - 20) * 100) / CHAMBER_HEIGHT}%`,
    border: "1px solid rgba(255,255,255,0.04)",
    borderRadius: "50%",
    pointerEvents: "none",
  },
  [theme.breakpoints.down("sm")]: {
    minHeight: 420,
  },
}));

const CentralGlyph = styled(Box)(() => ({
  position: "absolute",
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  width: 120,
  height: 120,
  borderRadius: "50%",
  background: `
    radial-gradient(circle at 30% 30%, rgba(255,255,255,0.15) 0%, transparent 50%),
    radial-gradient(circle at 70% 70%, rgba(0, 188, 212, 0.2) 0%, transparent 40%),
    #0d0d1a
  `,
  border: "1px solid rgba(255,255,255,0.1)",
  boxShadow: `
    0 0 40px rgba(88, 28, 135, 0.3),
    0 0 80px rgba(0, 188, 212, 0.15),
    inset 0 0 30px rgba(255,255,255,0.05)
  `,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 5,
  "&::before": {
    content: '"XI"',
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: "2.5rem",
    fontWeight: 700,
    color: "rgba(255,255,255,0.4)",
    letterSpacing: "0.05em",
  },
}));

const Station = styled(Box)<{
  $expanded: boolean;
  $color: string;
  $speaking: boolean;
  $permanent: boolean;
}>(({ $expanded, $color, $speaking, $permanent }) => {
  const size = $expanded ? STATION_SIZE_EXPANDED : STATION_SIZE;
  const baseGlow = $speaking ? `0 0 30px ${$color}, 0 0 60px ${$color}80` : `0 0 15px ${$color}60`;
  const expandedGlow = $expanded
    ? `0 0 40px ${$color}, 0 0 80px ${$color}60, inset 0 0 60px ${$color}20`
    : baseGlow;

  return {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: `min(${size}px, ${(size * 100) / 10}%)`,
    height: `min(${size}px, ${(size * 100) / 10}%)`,
    borderRadius: $expanded ? "24px" : "50%",
    transform: "translate(-50%, -50%)",
    transition: "all 400ms cubic-bezier(0.2, 0, 0.2, 1)",
    cursor: $expanded ? "default" : "pointer",
    background: $expanded
      ? `
        linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%),
        radial-gradient(ellipse at top, ${$color}20 0%, transparent 60%)
      `
      : `radial-gradient(circle at 30% 30%, ${$color}40 0%, ${$color}10 50%, #0a0a0f 100%)`,
    border: $expanded
      ? `1px solid ${$color}60`
      : $permanent
        ? `2px solid ${$color}`
        : `1px solid ${$color}40`,
    boxShadow: expandedGlow,
    display: "flex",
    flexDirection: $expanded ? "column" : "row",
    alignItems: "center",
    justifyContent: $expanded ? "flex-start" : "center",
    padding: $expanded ? 24 : 0,
    gap: $expanded ? 16 : 0,
    overflow: $expanded ? "auto" : "hidden",
    zIndex: $expanded ? 20 : $speaking ? 15 : 10,
    "&:hover": !$expanded && {
      boxShadow: `0 0 25px ${$color}, 0 0 50px ${$color}80`,
      borderColor: $color,
      transform: "translate(-50%, -50%) scale(1.1)",
      zIndex: 15,
    },
  };
});

const StationSigil = styled(Avatar)<{ $color: string; $expanded: boolean; $speaking: boolean }>(
  ({ $color, $expanded, $speaking }) => ({
    width: $expanded ? 96 : 56,
    height: $expanded ? 96 : 56,
    fontSize: $expanded ? "2.5rem" : "1.25rem",
    fontWeight: 700,
    background: `
      radial-gradient(circle at 30% 30%, ${$color}60 0%, ${$color}20 50%, #0d0d1a 100%)
    `,
    color: "text.primary",
    border: $expanded ? `2px solid ${$color}80` : `2px solid ${$color}`,
    boxShadow: $speaking
      ? `0 0 20px ${$color}, 0 0 40px ${$color}60, inset 0 0 20px ${$color}40`
      : `0 0 15px ${$color}80, inset 0 0 10px ${$color}30`,
    transition: "all 300ms cubic-bezier(0.2, 0, 0.2, 1)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  }),
);

const StationName = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.875rem",
  color: "text.primary",
  textAlign: "center",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "100%",
}));

const StationTitle = styled(Typography)(() => ({
  fontSize: "0.7rem",
  color: "rgba(255,255,255,0.5)",
  textAlign: "center",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "100%",
}));

const StationRole = styled(Chip, {
  shouldForwardProp: (propName) => propName !== "$permanent",
})<{ $permanent: boolean }>(({ $permanent }) => ({
  fontSize: "0.55rem",
  height: 18,
  fontWeight: 600,
  letterSpacing: "0.05em",
  backgroundColor: $permanent ? "rgba(255, 193, 7, 0.2)" : "rgba(255,255,255,0.08)",
  color: $permanent ? "#ffc107" : "rgba(255,255,255,0.6)",
  borderColor: $permanent ? "#ffc107" : "rgba(255,255,255,0.15)",
  "& .MuiChip-label": { padding: "0 6px" },
}));

const ExpandedContent = styled(Box)(() => ({
  width: "100%",
  display: "flex",
  flexDirection: "column",
  gap: 16,
  opacity: 1,
  animation: "fadeIn 200ms ease-out",
  "@keyframes fadeIn": {
    from: { opacity: 0, transform: "translateY(-10px)" },
    to: { opacity: 1, transform: "translateY(0)" },
  },
}));

const PersonaBlock = styled(Box)(() => ({
  padding: 16,
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: 8,
}));

const PersonaLabel = styled(Typography)(() => ({
  fontSize: "0.6rem",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: "rgba(255,255,255,0.4)",
  marginBottom: 8,
  display: "block",
}));

const PersonaText = styled(Typography)(() => ({
  fontSize: "0.75rem",
  lineHeight: 1.6,
  color: "rgba(255,255,255,0.8)",
}));

const ValuesRow = styled(Box)(() => ({
  display: "flex",
  flexWrap: "wrap",
  gap: 4,
}));

const ValueChip = styled(Chip, {
  shouldForwardProp: (propName) => propName !== "$color",
})<{ $color: string }>(({ $color }) => ({
  fontSize: "0.55rem",
  height: 20,
  fontWeight: 500,
  backgroundColor: `${$color}20`,
  color: $color,
  borderColor: `${$color}50`,
  "& .MuiChip-label": { padding: "0 8px" },
}));

const CloseButton = styled(IconButton)(() => ({
  position: "absolute",
  top: 8,
  right: 8,
  color: "rgba(255,255,255,0.4)",
  "&:hover": { color: "text.primary", backgroundColor: "rgba(255,255,255,0.1)" },
}));

const MessageLogPanel = styled(Paper)(() => ({
  position: "absolute",
  bottom: 0,
  left: 0,
  right: 0,
  maxHeight: "40%",
  backgroundColor: "rgba(10, 10, 15, 0.95)",
  borderTop: "1px solid rgba(255,255,255,0.08)",
  backdropFilter: "blur(20px)",
  display: "flex",
  flexDirection: "column",
  zIndex: 50,
}));

const LogHeader = styled(Box)(() => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "12px 16px",
  borderBottom: "1px solid rgba(255,255,255,0.06)",
}));

const LogTitle = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.75rem",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: "rgba(255,255,255,0.6)",
}));

const SpeakingIndicator = styled(Box)<{ $color: string; $active: boolean }>(
  ({ $color, $active }) => ({
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "4px 8px",
    backgroundColor: $active ? `${$color}20` : "transparent",
    borderRadius: 8,
    border: $active ? `1px solid ${$color}50` : "none",
    transition: "all 200ms ease",
  }),
);

const LogContent = styled(Box)(({ theme }) => ({
  flex: 1,
  overflowY: "auto",
  padding: theme.spacing(1.5, 2),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

const LogEntry = styled(Box)(() => ({
  display: "flex",
  gap: 12,
  padding: 8,
  backgroundColor: "rgba(255,255,255,0.02)",
  border: "1px solid rgba(255,255,255,0.04)",
  borderRadius: 8,
  animation: "slideIn 300ms ease-out",
  "@keyframes slideIn": {
    from: { opacity: 0, transform: "translateY(10px)" },
    to: { opacity: 1, transform: "translateY(0)" },
  },
}));

const LogEntryAvatar = styled(Avatar)<{ $color: string }>(({ $color }) => ({
  width: 32,
  height: 32,
  fontSize: "0.75rem",
  fontWeight: 700,
  backgroundColor: $color,
  color: "text.primary",
  flexShrink: 0,
}));

const LogEntryContent = styled(Box)(() => ({
  flex: 1,
  minWidth: 0,
}));

const LogEntrySender = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.7rem",
  color: "text.primary",
  marginBottom: 2,
}));

const LogEntryText = styled(Typography)(() => ({
  fontSize: "0.75rem",
  color: "rgba(255,255,255,0.7)",
  lineHeight: 1.5,
}));

const QuorumIndicator = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(1, 1.5),
  backgroundColor: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.05)",
  borderRadius: theme.shape.borderRadius,
  fontSize: "0.7rem",
  color: "rgba(255,255,255,0.6)",
}));

interface StationData {
  seat: number;
  identity: (typeof COUNCIL_IDENTITIES)[0] | null;
  member: CouncilMember | null;
  angle: number;
  x: number;
  y: number;
  color: string;
  isPermanent: boolean;
}

interface CouncilChamberProps {
  members: CouncilMember[];
  onSeatClick?: (member: CouncilMember) => void;
  discussionState?: {
    status: string;
    currentTurn: number;
    maxTurns: number;
    participantActorIds: string[];
    currentSpeakerIndex: number;
    messages: Array<{
      senderId: string;
      senderType: string;
      content: string;
      createdAt: string;
    }>;
  } | null;
}

function getDivisionColor(seat: number): string {
  const colors: Record<number, string> = {
    1: "#00bcd4",
    2: "#e91e63",
    3: "#2e7d32",
    4: "#ff9800",
    5: "#673ab7",
    6: "#607d8b",
    7: "#3f51b5",
    8: "#795548",
    9: "#009688",
    10: "#cddc39",
    11: "#9c27b0",
  };
  return colors[seat] || "#607d8b";
}

function getSeatAngle(seat: number): number {
  const startAngle = -Math.PI / 2;
  return startAngle + (seat - 1) * ((2 * Math.PI) / 11);
}

export function CouncilChamber({ members, onSeatClick, discussionState }: CouncilChamberProps) {
  const [expandedSeat, setExpandedSeat] = useState<number | null>(null);
  const [logVisible, setLogVisible] = useState(true);

  const memberBySeat = useMemo(() => new Map(members.map((m) => [m.seat, m])), [members]);

  const stations = useMemo<StationData[]>(() => {
    return COUNCIL_SEATS.map((seatNumber) => {
      const member = memberBySeat.get(seatNumber) ?? null;
      const identity = COUNCIL_IDENTITIES.find((i) => i.seat === seatNumber) ?? null;
      const isPermanent = PERMANENT_FOUNDER_SEATS.includes(seatNumber as 1 | 2 | 3 | 4);
      const angle = getSeatAngle(seatNumber);
      const x = Math.cos(angle) * ELLIPSE_RX;
      const y = Math.sin(angle) * ELLIPSE_RY;
      const color = getDivisionColor(seatNumber);

      return {
        seat: seatNumber,
        identity,
        member,
        angle,
        x,
        y,
        color,
        isPermanent,
      };
    });
  }, [memberBySeat]);

  const currentSpeakerSeat = useMemo(() => {
    if (!discussionState?.participantActorIds?.length) return null;
    const speakerAgentId =
      discussionState.participantActorIds[
        discussionState.currentSpeakerIndex % discussionState.participantActorIds.length
      ];
    if (!speakerAgentId) return null;
    const identity = COUNCIL_IDENTITIES.find((i) => i.agentId === speakerAgentId);
    return identity?.seat ?? null;
  }, [discussionState]);

  const recentMessages = useMemo(() => {
    if (!discussionState?.messages?.length) return [];
    return discussionState.messages.slice(-10);
  }, [discussionState?.messages]);

  const handleStationClick = (seat: number, member: CouncilMember | null) => {
    if (expandedSeat === seat) {
      setExpandedSeat(null);
    } else {
      setExpandedSeat(seat);
      if (member && onSeatClick) {
        onSeatClick(member);
      }
    }
  };

  const isSeatSpeaking = (seat: number) =>
    currentSpeakerSeat === seat && discussionState?.status === "running";

  return (
    <ChamberWrapper>
      <ChamberHeader>
        <ChamberTitle>
          <Typography
            variant="h5"
            component="h1"
            sx={{ fontWeight: 700, letterSpacing: "0.02em", color: "text.primary" }}
          >
            The Council Chamber
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <StatusBadge
              $active={discussionState?.status === "running"}
              label={
                discussionState?.status === "running"
                  ? `Turn ${discussionState.currentTurn}/${discussionState.maxTurns}`
                  : String(discussionState?.status?.toUpperCase() ?? "STANDBY")
              }
            />
            <QuorumIndicator>
              <span>●</span>
              <span>{memberBySeat.size}/11 Seats Occupied</span>
              <span>|</span>
              <span>Quorum: 7</span>
            </QuorumIndicator>
          </Box>
        </ChamberTitle>
        <Tooltip title="Toggle Message Log">
          <IconButton onClick={() => setLogVisible((v) => !v)} aria-label="Toggle message log">
            {logVisible ? (
              <ExpandMoreIcon />
            ) : (
              <ExpandMoreIcon sx={{ transform: "rotate(180deg)" }} />
            )}
          </IconButton>
        </Tooltip>
      </ChamberHeader>

      <EllipseContainer>
        <CentralGlyph />

        {stations.map((station) => {
          const isExpanded = expandedSeat === station.seat;
          const isSpeaking = isSeatSpeaking(station.seat);

          return (
            <Station
              key={station.seat}
              $expanded={isExpanded}
              $color={station.color}
              $speaking={isSpeaking}
              $permanent={station.isPermanent}
              style={{
                transform: `translate(-50%, -50%) translate(${(station.x * 100) / CHAMBER_WIDTH}%, ${(station.y * 100) / CHAMBER_HEIGHT}%)`,
              }}
              onClick={() => station.member && handleStationClick(station.seat, station.member)}
            >
              <StationSigil $color={station.color} $expanded={isExpanded} $speaking={isSpeaking}>
                {station.identity ? station.identity.name.charAt(0) : station.seat.toString()}
              </StationSigil>

              {!isExpanded && (
                <>
                  <StationName>{station.identity?.name ?? `Seat ${station.seat}`}</StationName>
                  <StationTitle>
                    {station.identity?.title ??
                      (station.isPermanent ? "PERMANENT FOUNDER" : "VACANT")}
                  </StationTitle>
                  <StationRole
                    label={station.isPermanent ? "FOUNDER" : "AT-LARGE"}
                    $permanent={station.isPermanent}
                  />
                </>
              )}

              {isExpanded && station.identity && (
                <>
                  <CloseButton
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedSeat(null);
                    }}
                    aria-label="Close station details"
                    size="small"
                  >
                    <CloseIcon fontSize="small" />
                  </CloseButton>
                  <StationName sx={{ fontSize: "1.125rem" }}>{station.identity.name}</StationName>
                  <StationTitle sx={{ fontSize: "0.75rem", color: station.color }}>
                    {station.identity.title}
                  </StationTitle>
                  <ExpandedContent>
                    <PersonaBlock>
                      <PersonaLabel>PERSONA</PersonaLabel>
                      <PersonaText>{station.identity.persona}</PersonaText>
                    </PersonaBlock>
                    <PersonaBlock>
                      <PersonaLabel>COMMUNICATION STYLE</PersonaLabel>
                      <PersonaText>{station.identity.communicationStyle}</PersonaText>
                    </PersonaBlock>
                    <PersonaBlock>
                      <PersonaLabel>CORE VALUES</PersonaLabel>
                      <ValuesRow>
                        {station.identity.coreValues.map((value) => (
                          <ValueChip
                            key={value}
                            label={value}
                            $color={station.color}
                            size="small"
                          />
                        ))}
                      </ValuesRow>
                    </PersonaBlock>
                    <PersonaBlock>
                      <PersonaLabel>EXPERTISE</PersonaLabel>
                      <ValuesRow>
                        {station.identity.expertise.map((exp) => (
                          <ValueChip
                            key={exp}
                            label={exp}
                            $color={station.color}
                            size="small"
                            variant="outlined"
                          />
                        ))}
                      </ValuesRow>
                    </PersonaBlock>
                    <PersonaBlock>
                      <PersonaLabel>DECISION APPROACH</PersonaLabel>
                      <PersonaText>{station.identity.decisionApproach}</PersonaText>
                    </PersonaBlock>
                  </ExpandedContent>
                </>
              )}

              {isSpeaking && !isExpanded && (
                <Box
                  sx={{
                    position: "absolute",
                    bottom: -8,
                    left: "50%",
                    transform: "translateX(-50%)",
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                    padding: "2px 8px",
                    backgroundColor: station.color,
                    borderRadius: 8,
                    fontSize: "0.55rem",
                    fontWeight: 700,
                    color: "text.primary",
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    animation: "pulse 1.5s ease-in-out infinite",
                    "@keyframes pulse": {
                      "0%, 100%": { opacity: 1, boxShadow: `0 0 10px ${station.color}` },
                      "50%": { opacity: 0.7, boxShadow: `0 0 20px ${station.color}` },
                    },
                  }}
                >
                  SPEAKING
                </Box>
              )}
            </Station>
          );
        })}
      </EllipseContainer>

      {logVisible && (
        <MessageLogPanel>
          <LogHeader>
            <LogTitle>Message Log</LogTitle>
            {discussionState && (
              <SpeakingIndicator
                $color={currentSpeakerSeat ? getDivisionColor(currentSpeakerSeat) : "#00bcd4"}
                $active={discussionState.status === "running"}
              >
                {discussionState.status === "running" && currentSpeakerSeat ? (
                  <>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        backgroundColor: getDivisionColor(currentSpeakerSeat),
                        animation: "pulse 1s ease-in-out infinite",
                        "@keyframes pulse": {
                          "0%, 100%": { opacity: 1 },
                          "50%": { opacity: 0.4 },
                        },
                      }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 500 }}>
                      {COUNCIL_IDENTITIES.find((i) => i.seat === currentSpeakerSeat)?.name ??
                        `Seat ${currentSpeakerSeat}`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Turn {discussionState.currentTurn}/{discussionState.maxTurns}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    {discussionState.status.toUpperCase()}
                  </Typography>
                )}
              </SpeakingIndicator>
            )}
          </LogHeader>
          <LogContent>
            {recentMessages.length === 0 ? (
              <Typography variant="body2" color="text.disabled" sx={{ textAlign: "center", py: 4 }}>
                No messages yet. Start a discussion to begin.
              </Typography>
            ) : (
              recentMessages.map((msg, idx) => {
                const identity = COUNCIL_IDENTITIES.find((i) => i.agentId === msg.senderId);
                const isOwner = msg.senderType === "owner";
                const color = identity
                  ? getDivisionColor(identity.seat)
                  : isOwner
                    ? "#00bcd4"
                    : "#607d8b";
                const name = identity ? identity.name : isOwner ? "Owner" : `Seat ${msg.senderId}`;

                return (
                  <LogEntry key={`${msg.senderId}-${msg.createdAt}-${idx}`}>
                    <LogEntryAvatar $color={color}>{name.charAt(0)}</LogEntryAvatar>
                    <LogEntryContent>
                      <LogEntrySender>{name}</LogEntrySender>
                      <LogEntryText>{msg.content}</LogEntryText>
                    </LogEntryContent>
                  </LogEntry>
                );
              })
            )}
          </LogContent>
        </MessageLogPanel>
      )}
    </ChamberWrapper>
  );
}
