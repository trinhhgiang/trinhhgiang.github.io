#!/usr/bin/env ruby
# frozen_string_literal: true

# Validates blog posts before they are published. Ruby standard library only.
#
#   ruby scripts/check-blog.rb            # check _posts/ and _drafts/
#   ruby scripts/check-blog.rb FILE...    # check specific files
#
# Exit code 1 when any error is found. Warnings never fail the check.

require "date"
require "yaml"

ROOT = File.expand_path("..", __dir__)
RESERVED_SLUGS = %w[tags category page feed].freeze
MAX_IMAGE_BYTES = 400 * 1024
POST_NAME = /\A(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|markdown)\z/
DRAFT_NAME = /\A([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|markdown)\z/

class PostCheck
  attr_reader :errors, :warnings, :slug

  def initialize(path, categories)
    @path = path
    @rel = path.sub("#{ROOT}/", "")
    @categories = categories
    @errors = []
    @warnings = []
    @draft_dir = @rel.start_with?("_drafts/")
  end

  def run
    check_filename
    data, body = read_front_matter
    return self unless data

    check_fields(data)
    check_dates(data)
    check_draft_flag(data)
    check_cover(data)
    check_body_images(body)
    self
  end

  private

  def error(msg) = @errors << msg
  def warn(msg) = @warnings << msg

  def check_filename
    name = File.basename(@path)
    if @draft_dir
      m = DRAFT_NAME.match(name)
      return error("draft filename must be lowercase-kebab-case.md (got #{name})") unless m

      @slug = m[1]
    else
      m = POST_NAME.match(name)
      return error("post filename must be YYYY-MM-DD-lowercase-slug.md (got #{name})") unless m

      begin
        @file_date = Date.iso8601(m[1])
      rescue Date::Error
        error("invalid date in filename: #{m[1]}")
      end
      @slug = m[2]
    end
    error("slug '#{@slug}' is reserved (#{RESERVED_SLUGS.join(', ')})") if RESERVED_SLUGS.include?(@slug)
  end

  def read_front_matter
    text = File.read(@path, encoding: "utf-8")
    m = text.match(/\A---\s*\n(.*?)\n---\s*(?:\n|\z)(.*)\z/m)
    unless m
      error("missing YAML front matter (--- block at the top)")
      return nil
    end
    data = YAML.safe_load(m[1], permitted_classes: [Date, Time]) || {}
    unless data.is_a?(Hash)
      error("front matter must be a YAML mapping")
      return nil
    end
    [data, m[2]]
  rescue Psych::SyntaxError => e
    error("front matter is not valid YAML: #{e.message.lines.first.strip}")
    nil
  end

  def blank?(value) = value.nil? || value.to_s.strip.empty?

  def check_fields(data)
    error("`title` is required") if blank?(data["title"])
    if blank?(data["description"])
      error("`description` is required (used for cards, search and SEO)")
    elsif !(50..200).cover?(data["description"].to_s.length)
      warn("`description` is #{data['description'].to_s.length} chars; 120–160 reads best in search results")
    end

    if blank?(data["category"])
      error("`category` is required; one of: #{@categories.join(' | ')}")
    elsif !@categories.include?(data["category"])
      error("unknown category '#{data['category']}'; use one of: #{@categories.join(' | ')}")
    end

    tags = data["tags"]
    if tags && !(tags.is_a?(Array) && tags.all? { |t| t.is_a?(String) && !t.strip.empty? })
      error("`tags` must be a YAML list of strings")
    end
    warn("no `tags` set") if tags.nil? || tags.empty?

    %w[featured draft].each do |key|
      next if data[key].nil? || [true, false].include?(data[key])

      error("`#{key}` must be true or false")
    end
  end

  def to_date(value, field)
    case value
    when nil then nil
    when Date then value
    when Time then value.to_date
    else
      Date.iso8601(value.to_s[0, 10])
    end
  rescue Date::Error
    error("`#{field}` is not a valid date (use YYYY-MM-DD): #{value.inspect}")
    nil
  end

  def check_dates(data)
    date = to_date(data["date"], "date")
    updated = to_date(data["updated"], "updated")
    published = @file_date || date
    if @file_date && date && date != @file_date
      warn("`date` (#{date}) differs from the filename date (#{@file_date}); Jekyll uses `date`")
      published = date
    end
    error("`updated` (#{updated}) is earlier than the publish date (#{published})") if updated && published && updated < published
    warn("publish date #{published} is in the future; with `future: true` it is published immediately") if !@draft_dir && published && published > Date.today
  end

  def check_draft_flag(data)
    return unless data["draft"] == true && !@draft_dir

    error("`draft: true` in _posts/ — GitHub Pages would still publish the page. Move it to _drafts/ or set draft: false")
  end

  def local_image(src)
    return nil if src.nil? || src.empty? || src.include?("://") || src.start_with?("data:", "#", "{{")

    File.join(ROOT, src.sub(%r{\A/}, "").sub(/[?#].*\z/, ""))
  end

  def check_image_file(src, label)
    file = local_image(src)
    return unless file

    if !File.file?(file)
      error("#{label} not found: #{src}")
    elsif File.size(file) > MAX_IMAGE_BYTES && !file.end_with?(".svg")
      warn("#{label} is #{File.size(file) / 1024} KB (#{src}); compress it or use WebP/AVIF")
    end
  end

  def check_cover(data)
    cover = data["cover"].to_s.sub(%r{\A\./}, "")
    return if cover.empty? || cover.include?("://")

    path = cover.start_with?("/") ? cover : "/images/blog/#{@slug}/#{cover}"
    check_image_file(path, "cover image")
    warn("`cover_alt` is missing; describe the cover for screen readers") if blank?(data["cover_alt"])
  end

  def check_body_images(body)
    body = body.gsub(/^(```|~~~).*?^\1/m, "") # ignore fenced code
    body.scan(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/).each do |alt, src|
      warn("image without alt text: #{src}") if alt.strip.empty?
      if !src.start_with?("/") && !src.include?("://")
        error("image path must start with / (e.g. /images/blog/#{@slug}/figure.png): #{src}")
        next
      end
      check_image_file(src, "image")
    end
  end
end

categories = YAML.safe_load(File.read(File.join(ROOT, "_data/blog.yml")))["categories"].map { |c| c["name"] }
files = ARGV.empty? ? Dir[File.join(ROOT, "{_posts,_drafts}/**/*.{md,markdown}")].sort : ARGV.map { |f| File.expand_path(f) }

if files.empty?
  puts "No posts or drafts found."
  exit 0
end

checks = files.map { |f| PostCheck.new(f, categories).run }
seen = Hash.new { |h, k| h[k] = [] }
checks.zip(files).each { |c, f| seen[c.slug] << f if c.slug }
seen.each do |slug, paths|
  next if paths.size < 2

  checks[files.index(paths.last)].errors << "slug '#{slug}' is also used by #{paths[0..-2].map { |p| p.sub("#{ROOT}/", '') }.join(', ')}"
end

error_count = 0
checks.zip(files).each do |c, f|
  rel = f.sub("#{ROOT}/", "")
  status = c.errors.empty? ? "ok  " : "FAIL"
  puts "#{status} #{rel}"
  c.errors.each { |e| puts "     error: #{e}" }
  c.warnings.each { |w| puts "     warn:  #{w}" }
  error_count += c.errors.size
end

puts
puts "#{files.size} file(s) checked, #{error_count} error(s)."
exit(error_count.zero? ? 0 : 1)
