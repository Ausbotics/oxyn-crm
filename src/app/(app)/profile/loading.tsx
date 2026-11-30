import { Skeleton, SkeletonCard, SkeletonHead, SkeletonPage } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading your profile">
      <SkeletonHead wide={200} />
      <div className="sk-card">
        <div className="sk-card-pad" style={{ flexDirection: "row", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <Skeleton w={72} h={72} circle />
          <div className="sk-stack" style={{ flex: 1, minWidth: 180 }}>
            <Skeleton w={180} h={22} r={8} />
            <Skeleton w={120} h={12} />
          </div>
          <Skeleton w={220} h={56} r={12} />
        </div>
      </div>
      <SkeletonCard>
        <div className="sk-card-pad" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 16 }}>
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} h={96} r={14} />
          ))}
        </div>
      </SkeletonCard>
    </SkeletonPage>
  );
}
