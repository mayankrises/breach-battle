import { prisma } from "@/lib/db";

const nextPowerOfTwo = (value: number) => {
  let power = 1;
  while (power < value) {
    power *= 2;
  }
  return power;
};

const buildSeedOrder = (size: number): number[] => {
  let seeds = [1, 2];

  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const expanded: number[] = [];

    for (const seed of seeds) {
      expanded.push(seed);
      expanded.push(nextSize + 1 - seed);
    }

    seeds = expanded;
  }

  return seeds;
};

export async function regenerateFixturesFromTeams() {
  const teams = await prisma.team.findMany({ orderBy: { createdAt: "asc" } });

  if (teams.length < 2) {
    await prisma.matchup.deleteMany();
    return {
      teams: teams.length,
      rounds: 0,
      matches: 0,
      byes: 0,
    };
  }

  const bracketSize = nextPowerOfTwo(teams.length);
  const byes = bracketSize - teams.length;
  const totalRounds = Math.log2(bracketSize);

  await prisma.matchup.deleteMany();

  const rounds: string[][] = [];
  let globalOrder = 1;

  for (let round = 1; round <= totalRounds; round += 1) {
    const matchesInRound = bracketSize / 2 ** round;
    rounds[round - 1] = [];

    for (let index = 0; index < matchesInRound; index += 1) {
      const created = await prisma.matchup.create({
        data: {
          round,
          order: globalOrder,
          teamAId: null,
          teamBId: null,
          winnerId: null,
          nextMatchId: null,
        },
      });
      rounds[round - 1].push(created.id);
      globalOrder += 1;
    }
  }

  for (let roundIndex = 0; roundIndex < rounds.length - 1; roundIndex += 1) {
    for (let matchIndex = 0; matchIndex < rounds[roundIndex].length; matchIndex += 1) {
      const nextMatchId = rounds[roundIndex + 1][Math.floor(matchIndex / 2)];
      await prisma.matchup.update({
        where: { id: rounds[roundIndex][matchIndex] },
        data: { nextMatchId },
      });
    }
  }

  const firstRoundMatches = rounds[0];
  const seedOrder = buildSeedOrder(bracketSize);

  for (let index = 0; index < firstRoundMatches.length; index += 1) {
    const seedA = seedOrder[index * 2];
    const seedB = seedOrder[index * 2 + 1];
    const teamAId = teams[seedA - 1]?.id ?? null;
    const teamBId = teams[seedB - 1]?.id ?? null;

    const winnerId = teamAId && !teamBId ? teamAId : !teamAId && teamBId ? teamBId : null;

    await prisma.matchup.update({
      where: { id: firstRoundMatches[index] },
      data: {
        teamAId,
        teamBId,
        winnerId,
      },
    });
  }

  if (rounds.length > 1) {
    for (let index = 0; index < firstRoundMatches.length; index += 1) {
      const match = await prisma.matchup.findUnique({ where: { id: firstRoundMatches[index] } });
      if (!match?.winnerId) {
        continue;
      }

      const nextMatchId = rounds[1][Math.floor(index / 2)];
      const useTeamASlot = index % 2 === 0;

      await prisma.matchup.update({
        where: { id: nextMatchId },
        data: useTeamASlot ? { teamAId: match.winnerId } : { teamBId: match.winnerId },
      });
    }
  }

  return {
    teams: teams.length,
    rounds: totalRounds,
    matches: rounds.flat().length,
    byes,
  };
}