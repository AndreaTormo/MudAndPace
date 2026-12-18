const Host = require('../models/host.model');
const Category = require('../models/category.model');
const Location = require('../models/location.model');
const Event = require('../models/event.model');
const Departure = require('../models/departure.model');
const User = require('../models/user.model');
const Profile = require('../models/profile.model');
const EventImage = require('../models/eventImage.model');
const Comment = require('../models/comment.model');
const Rating = require('../models/rating.model');
const AccessToken = require('../models/access.token.model');
const RefreshToken = require('../models/refresh.token.model');
const Cart = require('../models/cart.model');
const CartItem = require('../models/cart.item.model');
const IdempotencyKey = require('../models/idempotency.key.model');
const Order = require('../models/order.model');
const OrderItem = require('../models/order.item.model');
const Payment = require('../models/payment.model');
const PaymentStripe = require('../models/payment_stripe.model');
const PaymentPaypal = require('../models/payment_paypal.model');
const PaymentGoogle = require('../models/payment_google.model');
const Ticket = require('../models/ticket.model');

async function ensureIndexes() {
  await Promise.all([
    Host.ensureIndexes(),
    Category.ensureIndexes(),
    Location.ensureIndexes(),
    Event.ensureIndexes(),
    Departure.ensureIndexes(),
    User.ensureIndexes(),
    Profile.ensureIndexes(),
    EventImage.ensureIndexes(),
    Comment.ensureIndexes(),
    Rating.ensureIndexes(),
    AccessToken.ensureIndexes(),
    RefreshToken.ensureIndexes(),
    Cart.ensureIndexes(),
    CartItem.ensureIndexes(),
    IdempotencyKey.ensureIndexes(),
    Order.ensureIndexes(),
    OrderItem.ensureIndexes(),
    Payment.ensureIndexes(),
    PaymentStripe.ensureIndexes(),
    PaymentPaypal.ensureIndexes(),
    PaymentGoogle.ensureIndexes(),
    Ticket.ensureIndexes()
  ]);
}

module.exports = { ensureIndexes };
