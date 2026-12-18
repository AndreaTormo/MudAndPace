const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const Host = require('../../models/host.model');
const Category = require('../../models/category.model');
const Location = require('../../models/location.model');
const Event = require('../../models/event.model');
const Departure = require('../../models/departure.model');
const User = require('../../models/user.model');
const Profile = require('../../models/profile.model');
const Cart = require('../../models/cart.model');
const CartItem = require('../../models/cart.item.model');
const IdempotencyKey = require('../../models/idempotency.key.model');
const Order = require('../../models/order.model');
const OrderItem = require('../../models/order.item.model');
const Payment = require('../../models/payment.model');
const PaymentStripe = require('../../models/payment_stripe.model');
const PaymentPaypal = require('../../models/payment_paypal.model');
const PaymentGoogle = require('../../models/payment_google.model');
const Ticket = require('../../models/ticket.model');
const {
  SEED_DATE,
  oid,
  hosts,
  categories,
  locations,
  events,
  departures,
  experiences,
  experienceImages,
  users,
  demoAdminEmail
} = require('./data');
const {
  SEED_ASSETS_ROOT,
  UPLOADS_ROOT,
  EVENT_IMAGE_FOLDERS,
  resetDirectory,
  copyFiles
} = require('./assets');

async function seedUsers() {
  for (const item of users) {
    const passwordHash = await bcrypt.hash(item.password, 12);
    const user = await User.findOneAndUpdate(
      { email: item.email },
      {
        $set: {
          name: item.name,
          email: item.email,
          passwordHash,
          role: item.role,
          status: 'active',
          isActive: true,
          emailVerified: true,
          emailVerificationTokenHash: null,
          emailVerificationExpiresAt: null,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          deleted_at: null
        },
        $unset: { role_id: '' },
        $setOnInsert: { tokenVersion: 0 }
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await Profile.findOneAndUpdate(
      { userId: user._id },
      {
        $set: { ...item.profile, deleted_at: null },
        $setOnInsert: { userId: user._id }
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  }

  return users.length;
}

async function seedDatabase() {
  await Host.deleteMany({});
  await Category.deleteMany({});
  await Location.deleteMany({});
  await Event.deleteMany({});
  await Departure.deleteMany({});
  await CartItem.deleteMany({});
  await Cart.deleteMany({});
  await Ticket.deleteMany({});
  await PaymentStripe.deleteMany({});
  await PaymentPaypal.deleteMany({});
  await PaymentGoogle.deleteMany({});
  await Payment.deleteMany({});
  await OrderItem.deleteMany({});
  await Order.deleteMany({});
  await IdempotencyKey.deleteMany({});

  await Host.insertMany(hosts, { timestamps: false });
  await Category.insertMany(categories, { timestamps: false });
  await Location.insertMany(locations, { timestamps: false });
  await Event.insertMany(events, { timestamps: false });
  await Departure.insertMany(departures, { timestamps: false });
  const seededUsers = await seedUsers();
  const demoCommentAuthor = await User.findOne({ email: 'user@mudandpace.com' });
  const demoAdminAuthor = await User.findOne({ email: demoAdminEmail });
  const secondaryAdminAuthor = await User.findOne({ email: 'admin2@mudandpace.com' });
  const demoAuthors = [demoCommentAuthor, demoAdminAuthor, secondaryAdminAuthor]
    .filter(Boolean)
    .map((user) => user._id);

  const db = mongoose.connection.db;

  const utmb2026Id = oid('665a1b2c3d4e5f60718293f5');
  const utmb2026Departures = await Departure.find({ eventId: utmb2026Id }).sort({
    startDatetime: 1,
    _id: 1
  });
  const commentSeeds = [
    {
      _id: oid('665a1b2c3d4e5f6071829601'),
      departureIndex: 0,
      content: 'La OCC fue durísima, pero con unas vistas increíbles. La organización, de 10.',
      date: new Date('2026-08-27T12:30:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829602'),
      departureIndex: 1,
      content: 'Muy buena carrera, el paso por el col de la Forclaz es espectacular. Repetiría sin duda.',
      date: new Date('2026-08-27T19:15:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829603'),
      departureIndex: 2,
      content: 'He completado mi primera UTMB. Noche larga, pero llegar a Chamonix no se olvida.',
      date: new Date('2026-08-28T09:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829604'),
      departureIndex: 0,
      authorIndex: 1,
      content: 'Salida demasiado temprano y mucha niebla en el primer puerto. Aun así, terreno precioso.',
      date: new Date('2026-08-27T14:05:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829605'),
      departureIndex: 0,
      authorIndex: 2,
      content: 'La bajada final a Chamonix es espectacular. Muy bien señalizada y con buena animación.',
      date: new Date('2026-08-27T16:40:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829606'),
      departureIndex: 0,
      content: 'Distancia real algo superior a la anunciada, pero el desnivel merece la pena.',
      date: new Date('2026-08-27T18:10:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829607'),
      departureIndex: 1,
      authorIndex: 1,
      content: 'Carteles confusos en el paso de Switzerland y bastante tráfico en el primer tramo.',
      date: new Date('2026-08-27T20:30:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829608'),
      departureIndex: 1,
      authorIndex: 2,
      content: 'Avituallamientos muy completos y volunteers increíbles. La CCC me ha encantado.',
      date: new Date('2026-08-27T22:15:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829609'),
      departureIndex: 1,
      content: 'Ritmo exigente desde el principio. Me quedé sin fuerzas en el último col.',
      date: new Date('2026-08-28T07:45:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829610'),
      departureIndex: 2,
      authorIndex: 1,
      content: 'La noche se hizo larguísima y el frío en Courmayeur fue duro, pero la experiencia es única.',
      date: new Date('2026-08-28T10:20:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829611'),
      departureIndex: 2,
      authorIndex: 2,
      content: 'Ambiente increíble en la meta de Chamonix. Lágrimas de alegría al llegar.',
      date: new Date('2026-08-28T11:35:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829612'),
      departureIndex: 2,
      content: 'Logística de salida mejorable, con demasiada aglomeración en el zona de salida.',
      date: new Date('2026-08-28T13:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829613'),
      departureIndex: 0,
      authorIndex: 1,
      content: 'Organización impecable en controles y barreras. Repetiría la OCC sin dudarlo.',
      date: new Date('2026-08-28T15:25:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829614'),
      departureIndex: 1,
      authorIndex: 2,
      content: 'Desnivel brutal, pero las vistas desde el Grand Col Ferret compensan todo el esfuerzo.',
      date: new Date('2026-08-28T17:50:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829615'),
      departureIndex: 2,
      authorIndex: 1,
      content: 'Cruzar la meta con el amanecer en Chamonix fue el mejor momento del año.',
      date: new Date('2026-08-28T18:30:00Z')
    }
  ];
  const comments = demoAuthors.length
    ? commentSeeds.flatMap(({ departureIndex, authorIndex = 0, date, content, ...rest }) => {
        const departure = utmb2026Departures[departureIndex];
        if (!departure) {
          return [];
        }
        return [
          {
            ...rest,
            content,
            contentHash: crypto.createHash('sha256').update(content).digest('hex'),
            departureId: departure._id,
            userId: demoAuthors[authorIndex % demoAuthors.length],
            status: 'visible',
            deleted_at: null,
            created_At: date,
            updated_at: date
          }
        ];
      })
    : [];

  const ratingSeeds = [
    {
      _id: oid('665a1b2c3d4e5f6071829701'),
      departureIndex: 0,
      authorIndex: 0,
      score: 5,
      review: 'Organización excelente y un recorrido precioso. Repetiría sin dudarlo.',
      date: new Date('2026-08-27T13:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829702'),
      departureIndex: 0,
      authorIndex: 1,
      score: 4,
      review: 'Muy buena experiencia, aunque la niebla del principio limitó las vistas.',
      date: new Date('2026-08-27T14:30:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829703'),
      departureIndex: 0,
      authorIndex: 2,
      score: 3,
      review: 'Recorrido bonito pero la distancia real se notó más de lo esperado.',
      date: new Date('2026-08-27T16:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829704'),
      departureIndex: 1,
      authorIndex: 0,
      score: 4,
      review: 'Avituallamientos de lujo y ambiente excelente en todo el recorrido.',
      date: new Date('2026-08-27T21:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829705'),
      departureIndex: 1,
      authorIndex: 1,
      score: 2,
      review: 'Señalización mejorable y demasiada aglomeración en los primeros kilómetros.',
      date: new Date('2026-08-27T22:30:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829706'),
      departureIndex: 1,
      authorIndex: 2,
      score: 5,
      review: 'La CCC es una carrera increíble. El paso por Forclaz es inolvidable.',
      date: new Date('2026-08-28T08:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829707'),
      departureIndex: 2,
      authorIndex: 0,
      score: 5,
      review: 'La UTMB es dura, pero llegar a Chamonix no se olvida. Experiencia única.',
      date: new Date('2026-08-28T10:45:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829708'),
      departureIndex: 2,
      authorIndex: 1,
      score: 3,
      review: 'Muy bien organizada, aunque el frío nocturno se me hizo complicado.',
      date: new Date('2026-08-28T12:00:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829709'),
      departureIndex: 2,
      authorIndex: 2,
      score: 1,
      review: 'No fue mi día: fatiga, frío y problemas de estómago desde el primer tramo.',
      date: new Date('2026-08-28T13:30:00Z')
    },
    {
      _id: oid('665a1b2c3d4e5f6071829710'),
      departureIndex: 1,
      authorIndex: 0,
      score: 2,
      review: 'Valoración eliminada por el moderador por contenido duplicado.',
      date: new Date('2026-08-28T14:00:00Z'),
      deletedAt: new Date('2026-08-28T15:00:00Z')
    }
  ];
  const ratings = demoAuthors.length
    ? ratingSeeds.flatMap(({ departureIndex, authorIndex, date, deletedAt, ...rest }) => {
        const departure = utmb2026Departures[departureIndex];
        if (!departure) {
          return [];
        }
        return [
          {
            ...rest,
            eventId: utmb2026Id,
            departureId: departure._id,
            userId: demoAuthors[authorIndex % demoAuthors.length],
            deleted_at: deletedAt || null,
            created_At: date,
            updated_at: date
          }
        ];
      })
    : [];

  const eventImages = [];
  if (fs.existsSync(SEED_ASSETS_ROOT)) {
    for (const [eventId, folder] of Object.entries(EVENT_IMAGE_FOLDERS)) {
      const sourceDir = path.join(SEED_ASSETS_ROOT, folder);
      if (!fs.existsSync(sourceDir)) {
        continue;
      }

      const targetDir = path.join(UPLOADS_ROOT, 'events', eventId);
      resetDirectory(targetDir);
      copyFiles(sourceDir, targetDir);

      const files = fs.readdirSync(targetDir).sort();
      files.forEach((filename, index) => {
        eventImages.push({
          eventId: oid(eventId),
          url: `/uploads/events/${eventId}/${filename}`,
          filename,
          originalName: filename,
          mimeType: 'image/jpeg',
          size: fs.statSync(path.join(targetDir, filename)).size,
          alt: '',
          isCover: index === 0,
          order: index + 1,
          created_At: SEED_DATE,
          updated_at: SEED_DATE
        });
      });
    }

    const carouselSource = path.join(SEED_ASSETS_ROOT, 'carousel_shop');
    if (fs.existsSync(carouselSource)) {
      const carouselTarget = path.join(UPLOADS_ROOT, 'carousel');
      resetDirectory(carouselTarget);
      copyFiles(carouselSource, carouselTarget);
    }

    const organizersSource = path.join(SEED_ASSETS_ROOT, 'organizadores');
    if (fs.existsSync(organizersSource)) {
      const organizersTarget = path.join(UPLOADS_ROOT, 'organizadores');
      resetDirectory(organizersTarget);
      copyFiles(organizersSource, organizersTarget);
    }
  }

  await db.collection('experiences').deleteMany({});
  await db.collection('event_images').deleteMany({});
  await db.collection('experience_images').deleteMany({});
  await db.collection('comments').deleteMany({});
  await db.collection('ratings').deleteMany({});
  await db.collection('ai_comment_summaries').deleteMany({});
  await db.collection('ai_sentiment_analyses').deleteMany({});
  await db.collection('experiences').insertMany(experiences);
  await db.collection('experience_images').insertMany(experienceImages);
  if (eventImages.length) {
    await db.collection('event_images').insertMany(eventImages);
  }
  if (comments.length) {
    await db.collection('comments').insertMany(comments);
  }
  if (ratings.length) {
    await db.collection('ratings').insertMany(ratings);
  }

  await db.collection('experiences').createIndex({ eventId: 1 });
  await db.collection('experiences').createIndex({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });
  await db.collection('event_images').createIndex({ eventId: 1, order: 1 });
  await db.collection('event_images').createIndex({ eventId: 1, isCover: 1 });
  await db.collection('experience_images').createIndex({ experienceId: 1, order: 1 });
  await db.collection('experience_images').createIndex({ experienceId: 1, isCover: 1 });

  return {
    hosts: hosts.length,
    categories: categories.length,
    locations: locations.length,
    events: events.length,
    departures: departures.length,
    experiences: experiences.length,
    event_images: eventImages.length,
    experience_images: experienceImages.length,
    comments: comments.length,
    ratings: ratings.length,
    users: seededUsers,
    profiles: seededUsers
  };
}

module.exports = { seedDatabase };
