import { useQuery } from "@tanstack/react-query";
import { useRepositories } from "../providers/RepositoryProvider";

export function useGuildWar(month: string) {
  const { reports } = useRepositories();
  return useQuery({
    queryKey: ["guild-war", month],
    queryFn: () => reports.getGuildWar(month),
  });
}

export function useHallOfFame(season?: number) {
  const { reports } = useRepositories();
  return useQuery({
    queryKey: ["hall-of-fame", season ?? "latest"],
    queryFn: () => reports.getHallOfFame(season),
  });
}
