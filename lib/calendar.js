// proleptic Gregorian calendar with BigInt years, months and days

/**
 * Checks for a leap year of the proleptic Gregorian calendar.
 *
 * @param {bigint} year
 * @returns {boolean}
 */
function isLeapYear (year) {
  return year % 400n === 0n || (year % 4n === 0n && year % 100n !== 0n)
}

/**
 * The number of days of a month.
 *
 * @param {bigint} year
 * @param {bigint} month
 * @returns {bigint}
 */
function daysInMonth (year, month) {
  if (month === 2n) {
    return isLeapYear(year) ? 29n : 28n
  }

  return [4n, 6n, 9n, 11n].includes(month) ? 30n : 31n
}

/**
 * Integer division, also for negative numbers.
 *
 * @param {bigint} a
 * @param {bigint} b positive
 * @returns {bigint} the quotient rounded towards negative infinity
 */
function floorDiv (a, b) {
  return a / b - (a % b < 0n ? 1n : 0n)
}

/**
 * Months outside of 1 to 12 are carried over to the year.
 *
 * @param {bigint} year
 * @param {bigint} month
 * @param {bigint} day
 * @returns {bigint} days since 1970-01-01
 */
function daysFromDate (year, month, day) {
  year += floorDiv(month - 1n, 12n)
  month = (month - 1n - floorDiv(month - 1n, 12n) * 12n) + 1n

  // count years from March, so the leap day is the last day of the year
  const y = month > 2n ? year : year - 1n
  const era = floorDiv(y, 400n)
  const yearOfEra = y - era * 400n
  const dayOfYear = (153n * ((month + 9n) % 12n) + 2n) / 5n + day - 1n
  const dayOfEra = yearOfEra * 365n + yearOfEra / 4n - yearOfEra / 100n + dayOfYear

  return era * 146097n + dayOfEra - 719468n
}

export {
  daysFromDate,
  daysInMonth,
  isLeapYear
}
