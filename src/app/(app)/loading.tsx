import { Skeleton, SkeletonChartCard, SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonStats, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading your results">
      <div className="sk-split">
        <div className="sk-split-main">
          <SkeletonHead wide={260} sub={false} />
          <SkeletonStats cols={3} />
          <SkeletonChartCard h={120} />
          <div className="sk-stack">
            <Skeleton w={160} h={22} r={8} />
            <SkeletonTabs n={4} />
          </div>
          <SkeletonListCard rows={6} title={false} />
        </div>
        <div className="sk-split-side">
          <SkeletonChartCard h={160} />
          <SkeletonListCard rows={3} avatar />
        </div>
      </div>
    </SkeletonPage>
  );
}
