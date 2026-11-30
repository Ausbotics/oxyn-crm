import { Skeleton, SkeletonCard, SkeletonListCard, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading leads">
      <div className="sk-split">
        <div className="sk-split-main">
          <div className="sk-stack">
            <Skeleton w={140} h={22} r={8} />
            <SkeletonTabs n={4} />
          </div>
          <SkeletonListCard rows={8} avatar title={false} />
        </div>
        <div className="sk-split-side">
          <Skeleton h={40} r={12} />
          <SkeletonCard>
            <div className="sk-card-pad">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} h={36} r={10} />
              ))}
            </div>
          </SkeletonCard>
        </div>
      </div>
    </SkeletonPage>
  );
}
