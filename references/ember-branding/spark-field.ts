export const MAX_SPARKS = 400;

const FLOATS = 4;

interface Spark {
  age: number;
  driftX: number;
  driftY: number;
  life: number;
  size: number;
  x: number;
  y: number;
}

interface SparkStep {
  count: number;
  level: number;
  origin: number;
  seconds: number;
  wind: (x: number, y: number) => { x: number; y: number };
}

const spread = (amount: number) => (Math.random() + Math.random() - 1) * amount;

const light = (spark: Spark, origin: number) => {
  spark.age = 0;
  spark.life = 1.6 + Math.random() * 3;
  spark.size = 4 + Math.random() ** 3 * 8;
  spark.x = spread(0.8);
  spark.y = origin + spread(0.7);
  spark.driftX = spread(0.12);
  spark.driftY = 0.12 + Math.random() * 0.34;
};

export const createSparkField = () => {
  const sparks = Array.from({ length: MAX_SPARKS }, () => {
    const spark: Spark = { age: 0, driftX: 0, driftY: 0, life: 1, size: 0, x: 0, y: 0 };
    light(spark, 0);
    spark.age = Math.random() * spark.life;

    return spark;
  });

  const buffer = new Float32Array(MAX_SPARKS * FLOATS);

  return {
    buffer,
    burst: (x: number, y: number, amount: number) => {
      for (const spark of sparks.slice(0, amount)) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.3 + Math.random() * 1.1;
        light(spark, y);
        spark.x = x;
        spark.y = y;
        spark.life = 0.9 + Math.random() * 1.6;
        spark.driftX = Math.cos(angle) * speed;
        spark.driftY = Math.sin(angle) * speed * 0.8 + 0.4;
      }
    },
    step: ({ count, level, origin, seconds, wind }: SparkStep) => {
      for (const [index, spark] of sparks.entries()) {
        spark.age += seconds;

        if (spark.age >= spark.life) {
          light(spark, origin);
        }

        const air = wind(spark.x, spark.y);
        const drag = Math.exp(-0.9 * seconds);
        spark.driftX = spark.driftX * drag + (air.x * 2.4 + spread(0.5)) * seconds;
        spark.driftY = spark.driftY * drag + (air.y * 2 + 0.24) * seconds;
        spark.x += spark.driftX * seconds;
        spark.y += spark.driftY * seconds;

        const at = index * FLOATS;
        const left = 1 - spark.age / spark.life;
        const visible = index < count ? Math.min(1, level * 1.3) : 0;
        buffer[at] = spark.x;
        buffer[at + 1] = spark.y;
        buffer[at + 2] = left * Math.min(1, spark.age * 5) * visible;
        buffer[at + 3] = spark.size;
      }
    },
  };
};
