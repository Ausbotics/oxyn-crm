import { Skeleton, SkeletonChartCard, SkeletonHead, SkeletonPage, SkeletonStats } from "@/components/Skeleton";

/**
 * The shape of the loaded page: three numbers, the two full-width charts (sent each day, when you send),
 * then "From lead to follow-up" with its two cards side by side. The team section (everyone's view only) is left out.
 */
export default function Loading() {
  return (
    <SkeletonPage label="Loading insights">
      <SkeletonHead />
      <SkeletonStats cols={3} />
      <SkeletonChartCard h={180} />
      <SkeletonChartCard h={230} />
      <div className="sk-stack" style={{ gap: "var(--gap)" }}>
        <Skeleton w={200} h={24} r={8} />
        <div className="sk-grid2">
          <SkeletonChartCard h={300} />
          <SkeletonChartCard h={300} />
        </div>
      </div>
    </SkeletonPage>
  );
}
