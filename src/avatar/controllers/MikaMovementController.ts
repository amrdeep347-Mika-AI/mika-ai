/**
 * =========================================================
 * MIKA MOVEMENT CONTROLLER
 * =========================================================
 *
 * Controls Mika's physical classroom movement.
 *
 * This controller does NOT render Mika.
 *
 * It only manages:
 *
 * - Current position
 * - Target position
 * - Walking
 * - Facing direction
 * - Entering classroom
 * - Moving to board
 * - Returning from board
 * - Movement state
 *
 * Mika3D will read this information later and animate
 * the actual 3D character.
 *
 * =========================================================
 */

export type MikaMovementState =
  | "hidden"
  | "idle"
  | "entering"
  | "walkingToBoard"
  | "atBoard"
  | "walkingFromBoard"
  | "paused";

export type MikaFacingDirection =
  | "student"
  | "board"
  | "left"
  | "right";

export interface MikaPosition {
  x: number;
  y: number;
  z: number;
}

export interface MikaMovementSnapshot {
  state: MikaMovementState;

  position: MikaPosition;

  targetPosition: MikaPosition;

  facing: MikaFacingDirection;

  isMoving: boolean;

  progress: number;
}

/**
 * =========================================================
 * MOVEMENT LISTENER
 * =========================================================
 */

export type MikaMovementListener = (
  snapshot: MikaMovementSnapshot
) => void;

/**
 * =========================================================
 * MOVEMENT OPTIONS
 * =========================================================
 */

export interface MikaMovementOptions {
  duration?: number;

  easing?: "linear" | "easeInOut";
}

/**
 * =========================================================
 * DEFAULT POSITIONS
 * =========================================================
 *
 * Coordinate system:
 *
 *             BOARD
 *   -------------------------
 *
 *       Mika teaching area
 *
 *             STUDENT
 *
 * These are logical positions.
 *
 * We can adjust the actual values later according to the
 * classroom scene.
 *
 * =========================================================
 */

export const MIKA_CLASSROOM_POSITIONS = {
  /**
   * Position outside the visible classroom.
   */
  entrance: {
    x: -5,
    y: 0,
    z: 0,
  },

  /**
   * Mika's normal position in the classroom.
   */
  home: {
    x: -2,
    y: 0,
    z: 0,
  },

  /**
   * Position beside the transparent board.
   *
   * This is intentionally slightly to the left of the
   * board so Mika does not stand directly in front of it.
   */
  board: {
    x: 1.8,
    y: 0,
    z: 0,
  },

  /**
   * Position used when Mika is explaining something on
   * the board.
   */
  teaching: {
    x: 1.4,
    y: 0,
    z: 0,
  },
} as const;

/**
 * =========================================================
 * MIKA MOVEMENT CONTROLLER
 * =========================================================
 */

export class MikaMovementController {
  /**
   * Current movement state.
   */
  private state: MikaMovementState = "hidden";

  /**
   * Current Mika position.
   */
  private position: MikaPosition = {
    ...MIKA_CLASSROOM_POSITIONS.entrance,
  };

  /**
   * Current destination.
   */
  private targetPosition: MikaPosition = {
    ...MIKA_CLASSROOM_POSITIONS.entrance,
  };

  /**
   * Which direction Mika is facing.
   */
  private facing: MikaFacingDirection = "student";

  /**
   * Movement progress.
   *
   * 0 = beginning
   * 1 = finished
   */
  private progress = 0;

  /**
   * Subscribers.
   */
  private listeners =
    new Set<MikaMovementListener>();

  /**
   * Used to cancel the current movement.
   */
  private movementToken = 0;

  /**
   * =======================================================
   * GET SNAPSHOT
   * =======================================================
   */

  getSnapshot(): MikaMovementSnapshot {
    return {
      state: this.state,

      position: {
        ...this.position,
      },

      targetPosition: {
        ...this.targetPosition,
      },

      facing: this.facing,

      isMoving:
        this.state === "entering" ||
        this.state === "walkingToBoard" ||
        this.state === "walkingFromBoard",

      progress: this.progress,
    };
  }

  /**
   * =======================================================
   * GET POSITION
   * =======================================================
   */

  getPosition(): MikaPosition {
    return {
      ...this.position,
    };
  }

  /**
   * =======================================================
   * SET POSITION
   * =======================================================
   */

  setPosition(
    position: MikaPosition
  ): void {
    this.position = {
      ...position,
    };

    this.targetPosition = {
      ...position,
    };

    this.progress = 1;

    this.emit();
  }

  /**
   * =======================================================
   * SHOW MIKA
   * =======================================================
   *
   * Places Mika at the entrance.
   */

  show(): void {
    this.position = {
      ...MIKA_CLASSROOM_POSITIONS.entrance,
    };

    this.targetPosition = {
      ...MIKA_CLASSROOM_POSITIONS.entrance,
    };

    this.state = "idle";

    this.progress = 1;

    this.facing = "right";

    this.emit();
  }

  /**
   * =======================================================
   * HIDE MIKA
   * =======================================================
   */

  hide(): void {
    this.cancelMovement();

    this.state = "hidden";

    this.position = {
      ...MIKA_CLASSROOM_POSITIONS.entrance,
    };

    this.targetPosition = {
      ...MIKA_CLASSROOM_POSITIONS.entrance,
    };

    this.progress = 0;

    this.emit();
  }

  /**
   * =======================================================
   * ENTER CLASSROOM
   * =======================================================
   *
   * Mika walks from the entrance to her home position.
   */

  async enter(
    options: MikaMovementOptions = {}
  ): Promise<void> {
    this.state = "entering";

    this.facing = "right";

    this.emit();

    await this.moveTo(
      MIKA_CLASSROOM_POSITIONS.home,
      {
        duration:
          options.duration ?? 1800,

        easing:
          options.easing ?? "easeInOut",
      }
    );

    this.state = "idle";

    this.facing = "student";

    this.progress = 1;

    this.emit();
  }

  /**
   * =======================================================
   * WALK TO BOARD
   * =======================================================
   *
   * Mika walks naturally toward the board.
   */

  async walkToBoard(
    options: MikaMovementOptions = {}
  ): Promise<void> {
    this.state = "walkingToBoard";

    this.facing = "right";

    this.emit();

    await this.moveTo(
      MIKA_CLASSROOM_POSITIONS.teaching,
      {
        duration:
          options.duration ?? 1400,

        easing:
          options.easing ?? "easeInOut",
      }
    );

    this.state = "atBoard";

    this.facing = "board";

    this.progress = 1;

    this.emit();
  }

  /**
   * =======================================================
   * RETURN FROM BOARD
   * =======================================================
   */

  async walkFromBoard(
    options: MikaMovementOptions = {}
  ): Promise<void> {
    this.state = "walkingFromBoard";

    this.facing = "left";

    this.emit();

    await this.moveTo(
      MIKA_CLASSROOM_POSITIONS.home,
      {
        duration:
          options.duration ?? 1400,

        easing:
          options.easing ?? "easeInOut",
      }
    );

    this.state = "idle";

    this.facing = "student";

    this.progress = 1;

    this.emit();
  }

  /**
   * =======================================================
   * MOVE TO CUSTOM POSITION
   * =======================================================
   */

  async moveToPosition(
    position: MikaPosition,
    options: MikaMovementOptions = {}
  ): Promise<void> {
    await this.moveTo(
      position,
      options
    );
  }

  /**
   * =======================================================
   * FACE STUDENT
   * =======================================================
   */

  faceStudent(): void {
    this.facing = "student";

    this.emit();
  }

  /**
   * =======================================================
   * FACE BOARD
   * =======================================================
   */

  faceBoard(): void {
    this.facing = "board";

    this.emit();
  }

  /**
   * =======================================================
   * FACE LEFT
   * =======================================================
   */

  faceLeft(): void {
    this.facing = "left";

    this.emit();
  }

  /**
   * =======================================================
   * FACE RIGHT
   * =======================================================
   */

  faceRight(): void {
    this.facing = "right";

    this.emit();
  }

  /**
   * =======================================================
   * PAUSE MOVEMENT
   * =======================================================
   */

  pause(): void {
    if (
      this.state === "entering" ||
      this.state === "walkingToBoard" ||
      this.state === "walkingFromBoard"
    ) {
      this.state = "paused";

      this.emit();
    }
  }

  /**
   * =======================================================
   * RESUME MOVEMENT
   * =======================================================
   *
   * The actual movement animation is intentionally restarted
   * toward the current target.
   */

  async resume(): Promise<void> {
    if (this.state !== "paused") {
      return;
    }

    const target = {
      ...this.targetPosition,
    };

    this.state =
      this.isNear(
        target,
        this.position
      )
        ? "idle"
        : "walkingToBoard";

    this.emit();

    await this.moveTo(
      target,
      {
        duration: 1000,
        easing: "easeInOut",
      }
    );

    this.state = "idle";

    this.emit();
  }

  /**
   * =======================================================
   * STOP MOVEMENT
   * =======================================================
   */

  stop(): void {
    this.cancelMovement();

    this.state = "idle";

    this.progress = 1;

    this.emit();
  }

  /**
   * =======================================================
   * SUBSCRIBE
   * =======================================================
   */

  subscribe(
    listener: MikaMovementListener
  ): () => void {
    this.listeners.add(listener);

    /**
     * Immediately provide current state.
     */
    listener(
      this.getSnapshot()
    );

    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * =======================================================
   * INTERNAL MOVE
   * =======================================================
   */

  private async moveTo(
    target: MikaPosition,
    options: MikaMovementOptions
  ): Promise<void> {
    /**
     * Every movement receives a unique token.
     *
     * If a new movement starts while another one is running,
     * the old movement automatically stops updating Mika.
     */
    const token =
      ++this.movementToken;

    const start = {
      ...this.position,
    };

    this.targetPosition = {
      ...target,
    };

    this.progress = 0;

    const duration =
      Math.max(
        100,
        options.duration ?? 1000
      );

    const easing =
      options.easing ?? "easeInOut";

    const startTime =
      typeof performance !== "undefined"
        ? performance.now()
        : Date.now();

    return new Promise<void>(
      (resolve) => {
        const tick = (
          currentTime: number
        ) => {
          /**
           * Movement was cancelled.
           */
          if (
            token !== this.movementToken
          ) {
            resolve();
            return;
          }

          const elapsed =
            currentTime - startTime;

          const rawProgress =
            Math.min(
              elapsed / duration,
              1
            );

          const easedProgress =
            easing === "linear"
              ? rawProgress
              : this.easeInOut(
                  rawProgress
                );

          this.position = {
            x: this.lerp(
              start.x,
              target.x,
              easedProgress
            ),

            y: this.lerp(
              start.y,
              target.y,
              easedProgress
            ),

            z: this.lerp(
              start.z,
              target.z,
              easedProgress
            ),
          };

          this.progress =
            easedProgress;

          this.emit();

          if (
            rawProgress >= 1
          ) {
            this.position = {
              ...target,
            };

            this.progress = 1;

            this.emit();

            resolve();

            return;
          }

          this.requestFrame(tick);
        };

        this.requestFrame(tick);
      }
    );
  }

  /**
   * =======================================================
   * REQUEST FRAME
   * =======================================================
   *
   * Works both in browser and in environments where
   * requestAnimationFrame is unavailable.
   */

  private requestFrame(
    callback: (
      time: number
    ) => void
  ): void {
    if (
      typeof requestAnimationFrame !==
      "undefined"
    ) {
      requestAnimationFrame(
        callback
      );

      return;
    }

    setTimeout(() => {
      const time =
        typeof performance !== "undefined"
          ? performance.now()
          : Date.now();

      callback(time);
    }, 16);
  }

  /**
   * =======================================================
   * CANCEL MOVEMENT
   * =======================================================
   */

  private cancelMovement(): void {
    this.movementToken++;
  }

  /**
   * =======================================================
   * LINEAR INTERPOLATION
   * =======================================================
   */

  private lerp(
    start: number,
    end: number,
    amount: number
  ): number {
    return (
      start +
      (end - start) * amount
    );
  }

  /**
   * =======================================================
   * EASE IN / OUT
   * =======================================================
   */

  private easeInOut(
    value: number
  ): number {
    return (
      value < 0.5
        ? 2 * value * value
        : 1 -
          Math.pow(
            -2 * value + 2,
            2
          ) / 2
    );
  }

  /**
   * =======================================================
   * DISTANCE CHECK
   * =======================================================
   */

  private isNear(
    a: MikaPosition,
    b: MikaPosition
  ): boolean {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;

    return (
      Math.sqrt(
        dx * dx +
          dy * dy +
          dz * dz
      ) < 0.01
    );
  }

  /**
   * =======================================================
   * EMIT
   * =======================================================
   */

  private emit(): void {
    const snapshot =
      this.getSnapshot();

    this.listeners.forEach(
      (listener) => {
        try {
          listener(snapshot);
        } catch (error) {
          console.error(
            "Mika movement listener error:",
            error
          );
        }
      }
    );
  }
}

/**
 * =========================================================
 * SINGLE MOVEMENT CONTROLLER
 * =========================================================
 */

export const mikaMovementController =
  new MikaMovementController();