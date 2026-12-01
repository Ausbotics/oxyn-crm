import { Skeleton, SkeletonListCard, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading leads">
      <div className="sk-stack" style={{ maxWidth: "80rem", marginInline: "auto", width: "100%" }}>
        <Skeleton w={140} h={22} r={8} />
        <SkeletonTabs n={4} />
        <SkeletonListCard rows={8} avatar title={false} />
      </div>
    </SkeletonPage>
  );
}
