import { AccessPage, type LoginProps } from "@/app/login/access";

export default function Page(props: LoginProps) {
  return <AccessPage {...props} mode="staffSignup"/>;
}
