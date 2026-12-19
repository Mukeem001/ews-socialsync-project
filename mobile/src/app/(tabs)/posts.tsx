import PostsScreen from "../../PostsScreen";
import { useWorkspace } from "../../WorkspaceContext";
import { useRouter } from "expo-router";

export default function PostsRoute() {
  const { profileId } = useWorkspace();
  const router = useRouter();
  return (
    <PostsScreen
      profileId={profileId}
      onCreatePost={() => router.push("/(tabs)/create")}
    />
  );
}
