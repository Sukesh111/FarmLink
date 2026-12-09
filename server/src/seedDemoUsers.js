import { User } from './models/User.js'
import { Crop } from './models/Crop.js'
import { hashPassword } from './services/auth.js'

/**
 * Demo accounts, created once when the database has no users.
 * Change or remove them before you go live.
 */
const DEMO_USERS = [
  {
    name: 'Ramesh Gowda',
    email: 'farmer@farmlink.in',
    password: 'farm1234',
    role: 'farmer',
    phone: '9845021736',
    address: 'No. 42, 4th Cross, HSR Layout, Bengaluru 560102',
  },
  {
    name: 'Meera Sharma',
    email: 'consumer@farmlink.in',
    password: 'shop1234',
    role: 'consumer',
    phone: '9886130947',
    address: 'No. 8, 2nd Main, Jayanagar, Bengaluru 560041',
  },
]

export async function seedDemoUsers() {
  const count = await User.countDocuments()
  if (count > 0) return

  const created = []
  for (const demo of DEMO_USERS) {
    created.push(
      await User.create({
        name: demo.name,
        email: demo.email,
        passwordHash: hashPassword(demo.password),
        role: demo.role,
        phone: demo.phone,
        address: demo.address,
      })
    )
  }

  // Two crops for the demo farmer, so the pages are not empty.
  const farmer = created.find((user) => user.role === 'farmer')
  if (farmer) {
    await Crop.create([
      { owner: farmer._id, name: 'Tomato', quantity: 500, unit: 'kg', price: 24, location: 'Bengaluru' },
      { owner: farmer._id, name: 'Onion', quantity: 800, unit: 'kg', price: 30, location: 'Mysuru' },
    ])
  }

  console.log('[db] demo accounts created: farmer@farmlink.in and consumer@farmlink.in')
}
