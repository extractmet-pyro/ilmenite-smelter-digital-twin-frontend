import overview from "./overview.js";
import flowsheet from "./flowsheet.js";
import furnace3d from "./furnace3d.js";
import schematic from "./schematic.js";
import dynamic from "./dynamic.js";
import alarms from "./alarms.js";
import steady from "./steady.js";
import materials from "./materials.js";
import shaft from "./shaft.js";
import settler from "./settler.js";
import heat from "./heat.js";
import thermo from "./thermo.js";
import estimation from "./estimation.js";
import ml from "./ml.js";
import mpc from "./mpc.js";
import scenarios from "./scenarios.js";
import admin from "./admin.js";
import calibration from "./calibration.js";

export const VIEWS = { overview, flowsheet, furnace3d, schematic, dynamic, alarms, steady, materials, shaft, settler,
  heat, thermo, estimation, ml, mpc, scenarios, calibration, admin };
export const NAV = [
  { group: "Operate", items: ["overview", "flowsheet", "furnace3d", "schematic", "dynamic", "alarms"] },
  { group: "Process engineering", items: ["steady", "materials", "shaft", "settler", "heat", "thermo"] },
  { group: "Supervisory / AI", items: ["estimation", "ml", "mpc", "scenarios"] },
  { group: "System", items: ["calibration", "admin"] },
];
