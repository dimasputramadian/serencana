import {randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {createClient} from "@supabase/supabase-js";
import {expect,test,type Page} from "@playwright/test";

test.use({trace:"off",video:"off",screenshot:"off"});
test("workspace creation, bilingual navigation, invite, join and lifecycle",async({page, browser})=>{
  test.skip(process.env.PHASE03_LIVE_E2E!=="1","Dedicated development only");
  test.setTimeout(150000);
  page.setDefaultTimeout(15000);
  const env=Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/)
    .filter(line=>/^[A-Z_]+=/.test(line)).map(line=>{
      const i=line.indexOf("=");
      return [line.slice(0,i),line.slice(i+1).trim().replace(/^"|"$/g,"")];
    }));
  const admin=createClient(env.NEXT_PUBLIC_SUPABASE_URL!,env.SUPABASE_SERVICE_ROLE_KEY!,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const run=randomUUID();
  console.info("Synthetic browser run",run);
  async function login(tab:Page,index:number){
    const email="serencana-phase03d-"+run+"-"+index+"@example.com";
    const password="Fixture-"+randomUUID()+"-A1!";
    const made=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:"Tester "+index}});
    if(made.error) throw Error("Fixture creation failed "+made.error.code);
    await tab.goto("/login");
    await tab.getByLabel("Email").fill(email);
    await tab.locator('input[autocomplete="current-password"]').fill(password);
    await tab.getByRole("button",{name:"Masuk",exact:true}).click();
    await tab.waitForURL(/\/(dashboard|onboarding)/,{timeout:15000});
  }
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await login(page,0);
  await page.goto("/dashboard");
  await page.locator("summary").filter({hasText:"Buat ruang kerja"}).click();
  await page.getByLabel("Nama ruang kerja").fill("Phase 03D");
  await page.getByLabel("Templat").selectOption("travel");
  await button("Buat ruang kerja").click();
  await expect(page.getByRole("heading",{name:/Phase 03D/})).toBeVisible({timeout:15000});
  const base=page.url();
  await page.getByLabel("Bahasa").selectOption("en");
  await expect(page.getByRole("link",{name:"Members",exact:true})).toBeVisible({timeout:15000});
  for(const width of [320,375,768,1024,1440]){
    await page.setViewportSize({width,height:850});
    if(width<1024) await page.getByRole("button",{name:/Navigation/}).click();
    await expect(page.getByRole("link",{name:"Workspace settings"})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width<1024) await page.getByRole("button",{name:/Navigation/}).click();
  }
  await page.getByRole("link",{name:"Members",exact:true}).click();
  await button("Create invitation").click();
  const link=await page.getByLabel(/Copy now/).inputValue({timeout:15000});
  await expect(page.getByLabel("Room code")).toHaveValue(/^(?:[0-9A-F]{4}-){3}[0-9A-F]{4}$/);
  const peer=await browser.newPage({viewport:{width:320,height:740}});
  try{
    await login(peer,1);
    await peer.goto(link);
    await peer.getByRole("button",{name:"Gabung"}).click();
    await expect(peer.getByRole("heading",{name:/Phase 03D/})).toBeVisible({timeout:15000});
    await peer.goto(base+"/members");
    await expect(peer.getByText(/Tester 0/)).toBeVisible();
    await expect(peer.getByRole("button",{name:"Buat undangan"})).toHaveCount(0);
    expect(await peer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await peer.close();}
  await page.goto(base+"/settings");
  await page.getByLabel("Workspace name").fill("Phase 03D edited");
  await button("Save changes").click();
  await expect(page.getByRole("heading",{name:/Phase 03D edited/})).toBeVisible({timeout:15000});
  page.on("dialog",dialog=>dialog.accept());
  await button("Archive").click();
  await button("Restore").click();
  await button("Archive").click();
  await page.getByRole("textbox",{name:"Phase 03D edited",exact:true}).fill("Phase 03D edited");
  await button("Delete workspace").click();
  await page.waitForURL(/\/dashboard$/);
  await expect(page.getByText("Phase 03D edited")).toHaveCount(0);
});
