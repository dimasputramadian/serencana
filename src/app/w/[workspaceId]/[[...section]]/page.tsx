import {Workspace} from "@/features/workspaces/workspace";
export default async function Page({params}:{params:Promise<{workspaceId:string;section?:string[]}>}){
  const {workspaceId,section}=await params;
  return <Workspace id={workspaceId} section={section?.join("/")??"overview"}/>;
}
