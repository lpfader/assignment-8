import server from './server'

server(Number(process.env.PORT ?? 3000)).then(() => { console.log('Exiting Application') }).catch((err) => { console.error(err) })
