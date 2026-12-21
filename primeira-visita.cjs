process.env.PORT='4180'
process.env.DB_FILE=':memory:'
delete process.env.TEST_INVENTORY
require('./server.cjs').start()
