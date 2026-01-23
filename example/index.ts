import { to, toCtx, toResult, toResultCtx } from "../src/index";
import { OrgService } from "./mock";

const orgService = new OrgService();

async function main() {
  const [err1, org1] = await to(orgService.getOrganizationById("1"));

  if (err1) {
    console.error(err1.message);
  }
  console.log(org1?.id, org1?.name);

  const [err2] = await to(orgService.getOrganizationById("0"));

  if (err2) {
    console.error(err2.message);
  }

  const [err3] = await toCtx(orgService.getOrganizationById("0"), {
    action: "getOrganizationById",
    orgId: "0",
  });

  if (err3) {
    console.error(err3.message, err3.action, err3.orgId);
  }

  const r1 = await toResult(orgService.getOrganizationById("1"));

  if (r1.ok) {
    console.log(r1.data.name);
  }

  const r2 = await toResult(orgService.getOrganizationById("0"));

  if (!r2.ok) {
    console.error(r2.error.message);
  }

  const r3 = await toResultCtx(orgService.getOrganizationById("0"), {
    action: "getOrganizationById",
    orgId: "0",
  });

  if (!r3.ok) {
    console.error(r3.error.message, r3.error.action, r3.error.orgId);
  }
}

main();
