/** Everything that makes one car drive differently from another. The physics code never checks which car it is. */
export interface VehicleSpec {
  id: string; name: string; mass: number;
  wheelbase: number; track: number; wheelRadius: number; cgHeight: number;
  body: { width: number; height: number; length: number };
  spring: number; damper: number; travel: number;
  /** Peak friction front and rear, and how sharply grip builds with slip angle. */
  gripFront: number; gripRear: number; stiffness: number;
  torque: [rpm: number, newtonMetres: number][]; idle: number; redline: number;
  gears: number[]; reverse: number; finalDrive: number; efficiency: number; driveRear: number;
  brakeForce: number; brakeFront: number; dragArea: number; downforce: number;
  steerMax: number; steerRate: number;
  /** 0 = none, 1 = strong. Steadies the car when it turns more or less than the wheels ask for. */
  stability: number;
  /** Which engine it has, from ENGINES in audio/synth.ts: only the sound reads this. */
  engine: string;
  /** A motor that pulls from standstill and gives power back when it slows the car: all of the drive, or helping an engine. */
  motor?: 'electric' | 'hybrid';
  /** Slowing from lifting off the accelerator (m/s2), where a motor does it. */
  regen?: number;
  /** The collision outline: a car's (the default), a tall box, or a narrow one for two wheels. */
  shape?: 'car' | 'box' | 'thin';
}

/** The player's car, the Doyoda Aldis: sized like a current Corolla Altis. The game shows only the made-up name; no maker's badge is drawn. */
export const TUNER: VehicleSpec = {
  id: 'tuner', name: 'Doyoda Aldis', mass: 1260,
  wheelbase: 2.73, track: 1.57, wheelRadius: 0.33, cgHeight: 0.46,
  body: { width: 1.8, height: 0.66, length: 4.6 },
  spring: 46000, damper: 4200, travel: 0.3,
  gripFront: 1.12, gripRear: 1.18, stiffness: 11,
  torque: [[1000, 210], [2500, 330], [3500, 400], [5500, 390], [6800, 340], [7400, 260]], idle: 950, redline: 7200,
  gears: [3.4, 2.15, 1.55, 1.2, 0.98, 0.8], reverse: 3.3, finalDrive: 4.0, efficiency: 0.88, driveRear: 1,
  brakeForce: 14500, brakeFront: 0.62, dragArea: 0.78, downforce: 0.55,
  steerMax: 0.58, steerRate: 3.2, stability: 0.55,
  engine: 'i4t',
};
