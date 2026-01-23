export type Org = {
  id: string;
  name: string;
};

export class OrgService {
  async getOrganizationById(id: string): Promise<Org> {
    if (id === "0") {
      throw new Error("Organization not found");
    }

    return {
      id,
      name: "My Organization",
    };
  }
}
