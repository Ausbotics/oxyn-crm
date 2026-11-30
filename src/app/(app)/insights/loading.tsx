import { SkeletonChartCard, SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonStats } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading insights">
      <SkeletonHead />
      <SkeletonStats cols={4} />
      <div className="sk-grid2">
        <SkeletonChartCard h={200} />
        <SkeletonChartCard h={200} />
      </div>
      <SkeletonListCard rows={5} avatar />
    </SkeletonPage>
  );
}
