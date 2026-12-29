# Po wysłaniu tekstów i zrzutów: uwagi dla recenzenta, wybór kompilacji i raport, czego jeszcze brakuje.
# Nie zgłasza do recenzji. Log jest publiczny, dlatego dane konta testowego i kontakt tylko „jest / brak”.
require 'jwt'; require 'net/http'; require 'json'; require 'openssl'; require 'uri'
KEY = JSON.parse(File.read(ENV.fetch('ASC_JSON')))
WERSJA = ENV.fetch('WERSJA')
BUILD = File.read('fastlane/build.txt').strip

def token
  now = Time.now.to_i
  JWT.encode({ iss: KEY['issuer_id'], iat: now, exp: now + 900, aud: 'appstoreconnect-v1' }, OpenSSL::PKey::EC.new(KEY['key']), 'ES256', { kid: KEY['key_id'], typ: 'JWT' })
end

def api(method, path, body = nil)
  uri = URI("https://api.appstoreconnect.apple.com#{path}")
  req = Net::HTTP.const_get(method).new(uri)
  req['Authorization'] = "Bearer #{token}"; req['Content-Type'] = 'application/json'
  req.body = JSON.generate(body) if body
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |h| h.request(req) }
  unless res.is_a?(Net::HTTPSuccess)
    err = (JSON.parse(res.body)['errors'] || []).map { |e| "#{e['code']}: #{e['detail']}" }.join(' | ') rescue res.code
    raise "#{method} #{path.split('?').first}: #{res.code} #{err}"
  end
  res.body.to_s.empty? ? {} : JSON.parse(res.body)
end

def krok(nazwa)
  puts "#{nazwa}: #{yield}"
rescue StandardError => e
  puts "::warning::#{nazwa}: #{e.message}"
end

jest = ->(x) { x.to_s.strip.empty? ? 'BRAK' : 'jest' }
app = api(:Get, '/v1/apps?filter[bundleId]=pl.knoflow.vitaup&fields[apps]=bundleId')['data'].first or raise 'Brak aplikacji'
ver = api(:Get, "/v1/apps/#{app['id']}/appStoreVersions?filter[versionString]=#{WERSJA}&filter[platform]=IOS")['data'].first or raise "Brak wersji #{WERSJA}"
vid = ver['id']
puts "RAPORT wersja #{WERSJA}: #{ver['attributes']['appStoreState']}, wydanie: #{ver['attributes']['releaseType']}"

krok('RAPORT uwagi dla recenzenta') do
  notes = File.read('fastlane/metadata/review_information/notes.txt').strip
  d = api(:Get, "/v1/appStoreVersions/#{vid}/appStoreReviewDetail")['data']
  if d
    d = api(:Patch, "/v1/appStoreReviewDetails/#{d['id']}", { data: { type: 'appStoreReviewDetails', id: d['id'], attributes: { notes: notes } } })['data']
  else
    d = api(:Post, '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: { notes: notes }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: vid } } } } })['data']
  end
  a = d['attributes']
  "zapisane (#{a['notes'].to_s.length} znaków); konto testowe: wymagane=#{a['demoAccountRequired']}, login #{jest.(a['demoAccountName'])}, hasło #{jest.(a['demoAccountPassword'])}; kontakt: imię #{jest.(a['contactFirstName'])}, telefon #{jest.(a['contactPhone'])}, e-mail #{jest.(a['contactEmail'])}"
end

krok('RAPORT kompilacja') do
  all = api(:Get, "/v1/builds?filter[app]=#{app['id']}&sort=-uploadedDate&limit=6")['data']
  puts "RAPORT ostatnie kompilacje: #{all.map { |x| "#{x['attributes']['version']} #{x['attributes']['processingState']} #{x['attributes']['uploadedDate']}" }.join(' | ')}"
  b = all.find { |x| x['attributes']['version'] == BUILD } or raise "nie ma #{BUILD}"
  raise "#{BUILD} w stanie #{b['attributes']['processingState']}" unless b['attributes']['processingState'] == 'VALID'
  api(:Patch, "/v1/appStoreVersions/#{vid}/relationships/build", { data: { type: 'builds', id: b['id'] } })
  "#{BUILD} wybrana, szyfrowanie: #{b['attributes']['usesNonExemptEncryption'].inspect}"
end

krok('RAPORT języki') do
  api(:Get, "/v1/appStoreVersions/#{vid}/appStoreVersionLocalizations")['data'].map do |l|
    n = api(:Get, "/v1/appStoreVersionLocalizations/#{l['id']}/appScreenshotSets")['data'].map do |s|
      shots = api(:Get, "/v1/appScreenshotSets/#{s['id']}/appScreenshots")['data']
      "#{s['attributes']['screenshotDisplayType']} #{shots.length} (#{shots.map { |x| x.dig('attributes', 'assetDeliveryState', 'state') }.tally})"
    end
    "#{l['attributes']['locale']}: opis #{l['attributes']['description'].to_s.length}, nowości #{l['attributes']['whatsNew'].to_s.length}, zrzuty #{n.join(', ')}"
  end.join(' || ')
end

krok('RAPORT wiek') do
  api(:Get, "/v1/apps/#{app['id']}/appInfos")['data'].map do |i|
    r = api(:Get, "/v1/appInfos/#{i['id']}/ageRatingDeclaration")['data']['attributes']
    "#{i['attributes']['appStoreState'] || i['attributes']['state']}: #{i['attributes']['appStoreAgeRating']}, bez odpowiedzi: #{r.select { |_, v| v.nil? }.keys.join(', ')}; zdrowie: #{r.select { |k, _| k =~ /health|medical/i }}"
  end.join(' || ')
end
