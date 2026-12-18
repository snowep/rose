"use client";

import { COUNCIL_IDENTITIES } from "@/domains/council/identities";
import type { CouncilMember } from "@/domains/council/types";
import { COUNCIL_SEATS, PERMANENT_FOUNDER_SEATS } from "@/domains/council/types";
import {
  CHAMBER_BACKGROUNDS,
  CHAMBER_BORDERS,
  CHAMBER_GEOMETRY,
  CHAMBER_INTERACTION,
  CHAMBER_SEATS,
  CHAMBER_SPEAKER,
  CHAMBER_TEXT,
  SEAT_ROLE,
} from "@/theme/council-chamber";
import { Close as CloseIcon, ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, useState } from "react";

const CHAMBER_SIZE = CHAMBER_GEOMETRY.width;
const ORBIT_RADIUS_RATIO = CHAMBER_GEOMETRY.orbitRadiusRatio;
const SEAT_DIAMETER = CHAMBER_GEOMETRY.seatDiameter;

const ChamberWrapper = styled(Box)(() => ({
  display: "flex",
  flexDirection: "column",
  width: "100%",
  height: "100%",
  minHeight: 0,
  backgroundColor: CHAMBER_BACKGROUNDS.wrapper,
  overflow: "hidden",
  position: "relative",
}));

const ChamberHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: theme.spacing(2, 3),
  borderBottom: `1px solid ${CHAMBER_BORDERS.divider}`,
  position: "relative",
  zIndex: 10,
  backgroundColor: CHAMBER_BACKGROUNDS.panel,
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
  backgroundColor: $active ? "rgba(194, 24, 91, 0.15)" : "rgba(255, 255, 255, 0.08)",
  color: $active ? CHAMBER_TEXT.primary : CHAMBER_TEXT.secondary,
  borderColor: $active ? CHAMBER_TEXT.primary : "rgba(255,255,255,0.15)",
  "& .MuiChip-label": { padding: "0 8px" },
}));

const CircleStage = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  aspectRatio: 1,
  margin: "0 auto",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: `1px solid ${CHAMBER_BORDERS.divider}`,
  borderRadius: "50%",
  [theme.breakpoints.up("md")]: {
    maxWidth: CHAMBER_SIZE,
  },
}));

const CircleStation = styled(Box)<{
  $speaking: boolean;
  $vacant: boolean;
}>(({ $speaking, $vacant }) => {
  const borderColor = $speaking
    ? CHAMBER_SEATS.borderSpeaking
    : $vacant
      ? CHAMBER_SEATS.borderVacant
      : CHAMBER_SEATS.borderActive;

  return {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: SEAT_DIAMETER,
    height: SEAT_DIAMETER,
    borderRadius: "50%",
    transform: "translate(-50%, -50%)",
    transition: "all 400ms cubic-bezier(0.2, 0, 0.2, 1)",
    cursor: "pointer",
    background: CHAMBER_SEATS.fill,
    border: `1px solid ${borderColor}`,
    boxShadow: "none",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    gap: 0,
    overflow: "hidden",
    zIndex: $speaking ? 15 : 10,
    "&:hover": {
      backgroundColor: CHAMBER_INTERACTION.hoverBackground,
      borderColor: CHAMBER_INTERACTION.hoverBorder,
      transform: "translate(-50%, -50%) scale(1.05)",
      zIndex: 15,
    },
    "&:focus-visible": {
      outline: `3px solid ${CHAMBER_TEXT.primary}`,
      outlineOffset: 4,
      zIndex: 2,
    },
  };
});

const StationSigil = styled(Avatar)(() => ({
  width: "clamp(32px, 4vw, 56px)",
  height: "clamp(32px, 4vw, 56px)",
  fontSize: "1.25rem",
  fontWeight: 700,
  backgroundColor: CHAMBER_SEATS.fill,
  color: CHAMBER_TEXT.primary,
  border: `2px solid ${CHAMBER_BORDERS.seatIdle}`,
  boxShadow: "none",
  transition: "all 300ms cubic-bezier(0.2, 0, 0.2, 1)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
}));

const StationName = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.875rem",
  color: CHAMBER_TEXT.primary,
  textAlign: "center",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "100%",
}));

const StationTitle = styled(Typography)(() => ({
  fontSize: "0.7rem",
  color: CHAMBER_TEXT.secondary,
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
})<{ $permanent: boolean }>(({ $permanent }) => {
  const role = $permanent ? SEAT_ROLE.permanent : SEAT_ROLE.atLarge;
  return {
    fontSize: "0.55rem",
    height: 18,
    fontWeight: 600,
    letterSpacing: "0.05em",
    backgroundColor: role.background,
    color: role.color,
    borderColor: role.border,
    "& .MuiChip-label": { padding: "0 6px" },
  };
});

const PersonaBlock = styled(Box)(() => ({
  padding: 16,
  backgroundColor: "rgba(255, 255, 255, 0.03)",
  border: `1px solid ${CHAMBER_BORDERS.divider}`,
  borderRadius: 8,
}));

const PersonaLabel = styled(Typography)(() => ({
  fontSize: "0.6rem",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: CHAMBER_TEXT.disabled,
  marginBottom: 8,
  display: "block",
}));

const PersonaText = styled(Typography)(() => ({
  fontSize: "0.75rem",
  lineHeight: 1.6,
  color: CHAMBER_TEXT.secondary,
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
  backgroundColor: "rgba(255, 255, 255, 0.05)",
  color: $color,
  borderColor: "rgba(255, 255, 255, 0.1)",
  "& .MuiChip-label": { padding: "0 8px" },
}));

const MessageLogPanel = styled(Paper)(() => ({
  position: "absolute",
  bottom: 0,
  left: 0,
  right: 0,
  maxHeight: "40%",
  backgroundColor: CHAMBER_BACKGROUNDS.panel,
  borderTop: `1px solid ${CHAMBER_BORDERS.divider}`,
  display: "flex",
  flexDirection: "column",
  zIndex: 50,
}));

const LogHeader = styled(Box)(() => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "12px 16px",
  borderBottom: `1px solid ${CHAMBER_BORDERS.divider}`,
}));

const LogTitle = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.75rem",
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  color: CHAMBER_TEXT.disabled,
}));

const SpeakingIndicator = styled(Box)<{ $active: boolean }>(({ $active }) => ({
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "4px 8px",
  backgroundColor: $active ? "rgba(194, 24, 91, 0.15)" : "transparent",
  borderRadius: 8,
  border: $active ? `1px solid rgba(194, 24, 91, 0.5)` : "none",
  transition: "all 200ms ease",
}));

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
  backgroundColor: "rgba(255, 255, 255, 0.02)",
  border: `1px solid ${CHAMBER_BORDERS.divider}`,
  borderRadius: 8,
}));

const LogEntryAvatar = styled(Avatar)(() => ({
  width: 32,
  height: 32,
  fontSize: "0.75rem",
  fontWeight: 700,
  backgroundColor: CHAMBER_BACKGROUNDS.elevated,
  color: CHAMBER_TEXT.primary,
  flexShrink: 0,
}));

const LogEntryContent = styled(Box)(() => ({
  flex: 1,
  minWidth: 0,
}));

const LogEntrySender = styled(Typography)(() => ({
  fontWeight: 600,
  fontSize: "0.7rem",
  color: CHAMBER_TEXT.primary,
  marginBottom: 2,
}));

const LogEntryText = styled(Typography)(() => ({
  fontSize: "0.75rem",
  color: CHAMBER_TEXT.secondary,
  lineHeight: 1.5,
}));

const QuorumIndicator = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(1, 1.5),
  backgroundColor: "rgba(255, 255, 255, 0.03)",
  border: `1px solid ${CHAMBER_BORDERS.divider}`,
  borderRadius: theme.shape.borderRadius,
  fontSize: "0.7rem",
  color: CHAMBER_TEXT.secondary,
}));

interface StationData {
  seat: number;
  identity: (typeof COUNCIL_IDENTITIES)[0] | null;
  member: CouncilMember | null;
  angle: number;
  x: number;
  y: number;
  isPermanent: boolean;
  isVacant: boolean;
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
      const isVacant = !member && !identity;
      const angle = getSeatAngle(seatNumber);
      // Express the orbit as a percentage of the stage so seats scale with
      // the available width instead of overflowing narrow mobile viewports.
      const x = 50 + Math.cos(angle) * ORBIT_RADIUS_RATIO * 50;
      const y = 50 + Math.sin(angle) * ORBIT_RADIUS_RATIO * 50;

      return {
        seat: seatNumber,
        identity,
        member,
        angle,
        x,
        y,
        isPermanent,
        isVacant,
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

  const expandedStation = stations.find((s) => s.seat === expandedSeat);
  const expandedIdentity = expandedStation?.identity ?? null;
  const expandedMember = expandedStation?.member ?? null;

  const handleDialogClose = () => {
    setExpandedSeat(null);
  };

  const isSeatSpeaking = (seat: number) =>
    currentSpeakerSeat === seat && discussionState?.status === "running";

  return (
    <ChamberWrapper data-testid="council-chamber">
      <ChamberHeader>
        <ChamberTitle>
          <Typography
            variant="h5"
            component="h1"
            sx={{ fontWeight: 700, letterSpacing: "0.02em", color: CHAMBER_TEXT.primary }}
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
              <span>Quorum: 6</span>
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

      <CircleStage data-testid="council-stage">
        {stations.map((station) => {
          const isExpanded = expandedSeat === station.seat;
          const isSpeaking = isSeatSpeaking(station.seat);

          return (
            <CircleStation
              key={station.seat}
              $speaking={isSpeaking}
              $vacant={station.isVacant}
              data-testid={"council-seat-" + station.seat}
              role={station.member ? "button" : undefined}
              tabIndex={station.member ? 0 : undefined}
              aria-label={
                station.member
                  ? `Open details for ${station.identity?.name ?? `Seat ${station.seat}`}`
                  : undefined
              }
              aria-haspopup={station.member ? "dialog" : undefined}
              aria-expanded={station.member ? expandedSeat === station.seat : undefined}
              style={{
                left: `${station.x}%`,
                top: `${station.y}%`,
                transform: "translate(-50%, -50%)",
              }}
              onClick={() => {
                if (station.member) {
                  handleStationClick(station.seat, station.member);
                }
              }}
              onKeyDown={(event) => {
                if (!station.member) return;

                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleStationClick(station.seat, station.member);
                }
              }}
            >
              <StationSigil data-testid="station-sigil">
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
                    backgroundColor: CHAMBER_SPEAKER.badgeBackground,
                    borderRadius: 8,
                    fontSize: "0.55rem",
                    fontWeight: 700,
                    color: CHAMBER_SPEAKER.badgeText,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                  }}
                >
                  SPEAKING
                </Box>
              )}
            </CircleStation>
          );
        })}
      </CircleStage>

      <Dialog
        data-testid="council-seat-detail"
        open={expandedIdentity != null && expandedMember != null}
        onClose={handleDialogClose}
        maxWidth="sm"
        aria-labelledby="council-seat-detail-title"
        sx={{ maxWidth: "calc(100% - 32px)" }}
      >
        <DialogTitle id="council-seat-detail-title" sx={{ py: 2, px: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <Avatar sx={{ width: 48, height: 48, fontSize: "1.5rem" }}>
              {(expandedIdentity?.name ?? "").charAt(0)}
            </Avatar>
            <Typography variant="h6" sx={{ flex: 1, minWidth: 0 }}>
              {expandedIdentity?.name}
            </Typography>
            <IconButton size="small" onClick={handleDialogClose} aria-label="Close seat details">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ py: 2, px: 3, maxHeight: "80vh", overflowY: "auto" }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mb: 2 }}>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              sx={{ textTransform: "uppercase", letterSpacing: "0.1em" }}
            >
              {expandedIdentity?.title}
            </Typography>
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                fontSize: "0.7rem",
                fontWeight: 600,
                textTransform: "uppercase",
                color: CHAMBER_TEXT.primary,
              }}
            >
              <Typography component="span">●</Typography>
              <Typography component="span">
                {expandedMember ? expandedMember.role : "Member"}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <PersonaBlock>
              <PersonaLabel>PERSONA</PersonaLabel>
              <PersonaText>{expandedIdentity?.persona}</PersonaText>
            </PersonaBlock>
            <PersonaBlock>
              <PersonaLabel>COMMUNICATION STYLE</PersonaLabel>
              <PersonaText>{expandedIdentity?.communicationStyle}</PersonaText>
            </PersonaBlock>
            <PersonaBlock>
              <PersonaLabel>CORE VALUES</PersonaLabel>
              <ValuesRow>
                {expandedIdentity?.coreValues.map((value) => (
                  <ValueChip
                    key={value}
                    label={value}
                    $color={CHAMBER_TEXT.secondary}
                    size="small"
                  />
                ))}
              </ValuesRow>
            </PersonaBlock>
            <PersonaBlock>
              <PersonaLabel>EXPERTISE</PersonaLabel>
              <ValuesRow>
                {expandedIdentity?.expertise.map((exp) => (
                  <ValueChip
                    key={exp}
                    label={exp}
                    $color={CHAMBER_TEXT.secondary}
                    size="small"
                    variant="outlined"
                  />
                ))}
              </ValuesRow>
            </PersonaBlock>
            <PersonaBlock>
              <PersonaLabel>DECISION APPROACH</PersonaLabel>
              <PersonaText>{expandedIdentity?.decisionApproach}</PersonaText>
            </PersonaBlock>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button variant="outlined" size="small" onClick={handleDialogClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {logVisible && (
        <MessageLogPanel>
          <LogHeader>
            <LogTitle>Message Log</LogTitle>
            {discussionState && (
              <SpeakingIndicator $active={discussionState.status === "running"}>
                {discussionState.status === "running" && currentSpeakerSeat ? (
                  <>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        backgroundColor: CHAMBER_SPEAKER.pulseDot,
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
                const name = identity ? identity.name : isOwner ? "Owner" : `Seat ${msg.senderId}`;

                return (
                  <LogEntry key={`${msg.senderId}-${msg.createdAt}-${idx}`}>
                    <LogEntryAvatar>{name.charAt(0)}</LogEntryAvatar>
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
