type NativeIntent = {
  path: string;
  initial: boolean;
};

export function redirectSystemPath({ path }: NativeIntent) {
  try {
    const url = new URL(path, "socialsync://app");
    if (
      url.protocol === "socialsync:" &&
      (url.hostname === "oauth" || url.pathname === "/oauth")
    ) {
      return `/oauth${url.search}${url.hash}`;
    }
    return path;
  } catch {
    console.error("Could not parse an incoming SocialSync deep link.");
    return "/";
  }
}
