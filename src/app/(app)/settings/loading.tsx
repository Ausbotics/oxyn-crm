import { Skeleton, SkeletonCard, SkeletonHead, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading settings">
      <SkeletonHead wide={160} />
      <SkeletonTabs n={3} />
      {[0, 1].map((i) => (
        <SkeletonCard key={i}>
          <div className="sk-card-pad">
            <Skeleton h={38} r={10} />
            <Skeleton h={38} r={10} />
            <Skeleton w={120} h={36} r={10} />
          </div>
        </SkeletonCard>
      ))}
    </SkeletonPage>
  );
}
