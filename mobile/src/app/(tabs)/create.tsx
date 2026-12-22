import CreatePostScreen from "../../CreatePostScreen";
import { useWorkspace } from "../../WorkspaceContext";
import { router } from "expo-router";

export default function CreateRoute() {
  const { profileId } = useWorkspace();
  return (
    <CreatePostScreen
      profileId={profileId}
      onManageAccounts={() => router.navigate("/(tabs)/accounts")}
    />
  );
}
