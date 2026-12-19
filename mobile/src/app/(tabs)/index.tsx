import DashboardScreen from "../../DashboardScreen";
import { useWorkspace } from "../../WorkspaceContext";
import { router } from "expo-router";

export default function OverviewRoute() {
  const { profileId } = useWorkspace();
  return (
    <DashboardScreen
      profileId={profileId}
      onCreatePost={() => router.navigate("/(tabs)/create")}
      onManageAccounts={() => router.navigate("/(tabs)/accounts")}
      onViewPosts={() => router.navigate("/(tabs)/posts")}
    />
  );
}
